import json
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.contrib import messages
from django.db import connection
from django.forms.models import model_to_dict
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone

import jalali_utils
from bimemasajed1.decorators import is_json_request
from forms.models import MainRegistration
from forms.views import get_signup_from_session

from .forms import Coverage_Form
from .models import Coverage, Insurance
from .services.base_calculator import BaseCalculator
from .services.coverage_calculator import CoverageCalculator

INSURANCE_LOCK_DAYS = 365


def _insurance_table_columns():
    try:
        with connection.cursor() as cursor:
            desc = connection.introspection.get_table_description(cursor, Insurance._meta.db_table)
        return {col.name for col in desc}
    except Exception:
        return set()


def _to_decimal(val, default=0):
    try:
        if val is None or val == '':
            return Decimal(str(default))
        return Decimal(str(val))
    except (InvalidOperation, ValueError, TypeError):
        return Decimal(str(default))


def get_mosque_policy_lock(signup, mosque):
    policy = (
        Insurance.objects.filter(
            signup=signup,
            coverage__mosque=mosque,
            status__in=['paid', 'issuing', 'payment_completed', 'issued'],
        )
        .only('id', 'status', 'issued_at', 'valid_until', 'created_at')
        .order_by('-issued_at', '-created_at')
        .first()
    )

    if not policy:
        return None, False, None

    if policy.status in ['paid', 'issuing', 'payment_completed']:
        return policy, True, None

    if not policy.issued_at:
        return policy, True, None

    lock_until = policy.issued_at + timedelta(days=INSURANCE_LOCK_DAYS)
    is_active = timezone.now() < lock_until
    return policy, is_active, lock_until


def _create_insurance_compat(signup, coverage, status, premium_quote=None, issued_at=None, valid_until=None):
    cols = _insurance_table_columns()
    has_extras = {'tracking_code', 'endorsement_requested', 'endorsement_notes'}.issubset(cols)
    if has_extras or not cols:
        obj = Insurance.objects.create(
            signup=signup,
            coverage=coverage,
            status=status,
            premium_quote=premium_quote,
            issued_at=issued_at,
            valid_until=valid_until,
        )
        return obj.id, obj.tracking_code

    now = timezone.now()
    with connection.cursor() as cursor:
        cursor.execute(
            f'INSERT INTO "{Insurance._meta.db_table}" '
            '(signup_id, coverage_id, premium_quote, status, created_at, updated_at, issued_at, valid_until) '
            'VALUES (%s, %s, %s, %s, %s, %s, %s, %s)',
            [signup.id, coverage.id, premium_quote, status, now, now, issued_at, valid_until],
        )
        return cursor.lastrowid, None


def get_all_data_for_main(main):
    if not main:
        return None

    main_dict = model_to_dict(main)
    main_dict.pop('id', None)
    main_dict.pop('registration', None)
    main_verbose = {main._meta.get_field(k).verbose_name: v for k, v in main_dict.items()}

    person_list = []
    for p in main.persons.all():
        d = model_to_dict(p)
        d.pop('id', None)
        d.pop('registration', None)
        person_list.append({p._meta.get_field(k).verbose_name: v for k, v in d.items()})

    board_list = []
    for b in main.TrusteesBoard.all():
        d = model_to_dict(b)
        d.pop('id', None)
        d.pop('registration', None)
        board_list.append({b._meta.get_field(k).verbose_name: v for k, v in d.items()})

    building_list = []
    for b in main.building.all():
        d = model_to_dict(b)
        d.pop('id', None)
        d.pop('registration', None)
        building_list.append({b._meta.get_field(k).verbose_name: v for k, v in d.items()})

    return {
        'data': {
            'اطلاعات مسجد': main_verbose,
            'اطلاعات خادمین': person_list,
            'اطلاعات هیات امنا': board_list,
            'اطلاعات ساختمان': building_list,
        },
        'objects': {
            'main': main,
            'buildings': main.building.all(),
        },
    }


def get_all_data_for_signup(request):
    signup = get_signup_from_session(request)
    main = MainRegistration.objects.filter(registration=signup).first()
    if not main:
        return None
    return get_all_data_for_main(main)


def alldata_json(request):
    if request.method == 'POST':
        signup = get_signup_from_session(request)
        if not signup:
            messages.error(request, 'ابتدا وارد شوید!')
            return redirect('login')

        data = get_all_data_for_signup(request)
        if not data:
            messages.error(request, 'ابتدا اطلاعات مسجد را تکمیل کنید')
            return redirect('mainform')
        return JsonResponse(data['data'])
    return redirect('/')


def get_main_for_signup(request):
    signup = get_signup_from_session(request)
    if not signup:
        return None
    return MainRegistration.objects.filter(registration=signup).first()


def newinsurance_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        messages.error(request, 'ابتدا وارد شوید!')
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        try:
            payload = json.loads((request.body.decode('utf-8') if request.body else '{}') or '{}')
        except (UnicodeDecodeError, json.JSONDecodeError):
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        mosque_id = payload.get('mosqueId') or payload.get('mosque_id')
        mains = MainRegistration.objects.filter(registration=signup)
        selected = mains.filter(id=mosque_id).first() if mosque_id else mains.first()
        if not selected:
            return JsonResponse({'error': 'ابتدا اطلاعات مسجد را وارد نمایید'}, status=400)

        is_endorsement = bool(payload.get('isEndorsement', False))
        submit_request = bool(payload.get('submitRequest', False))
        active_policy, policy_lock_active, _ = get_mosque_policy_lock(signup, selected)
        if policy_lock_active or active_policy:
            return JsonResponse(
                {'error': 'حق بیمه این مسجد پرداخت شده و پرونده در صف صدور یا فعال است. امکان افزودن پوشش وجود ندارد و تغییرات فقط از طریق الحاقیه امکان‌پذیر است.'},
                status=403,
            )

        cov_data = payload.get('coverage') or {}
        die_opt = str(cov_data.get('die_increase_option') or '2')
        if die_opt not in ('1', '2', '3'):
            die_opt = '2'

        existing_cov = Coverage.objects.filter(signup=signup, mosque=selected).order_by('-id').first()
        cov_fields = {
            'vahanele_motori': bool(cov_data.get('vahanele_motori', False)),
            'hazine_pezezhki': bool(cov_data.get('hazine_pezezhki', False)),
            'jange_az_sanavi': bool(cov_data.get('jange_az_sanavi', False)),
            'tabareh_66': bool(cov_data.get('tabareh_66', False)),
            'masouliat_ashkhas_sevom': bool(cov_data.get('masouliat_ashkhas_sevom', False)),
            'tedad_diyat': bool(cov_data.get('tedad_diyat', False)),
            'mamooriat_kharej': bool(cov_data.get('mamooriat_kharej', False)),
            'masouliat_mojri': bool(cov_data.get('masouliat_mojri', False)),
            'gharamat_roozane': bool(cov_data.get('gharamat_roozane', False)),
            'hazine_kargoshay': bool(cov_data.get('hazine_kargoshay', False)),
            'tabareh_66_person': _to_decimal(cov_data.get('tabareh_66_person'), 0),
            'tabareh_66_total': _to_decimal(cov_data.get('tabareh_66_total'), 0),
            'mamooriat_kharej_person': _to_decimal(cov_data.get('mamooriat_kharej_person'), 0),
            'mamooriat_kharej_total': _to_decimal(cov_data.get('mamooriat_kharej_total'), 0),
            'gharamat_roozane_person': _to_decimal(cov_data.get('gharamat_roozane_person'), 0),
            'gharamat_roozane_total': _to_decimal(cov_data.get('gharamat_roozane_total'), 0),
            'hazine_kargoshay_person': _to_decimal(cov_data.get('hazine_kargoshay_person'), 0),
            'hazine_kargoshay_total': _to_decimal(cov_data.get('hazine_kargoshay_total'), 0),
            'die_increase': bool(cov_data.get('die_increase', False)),
            'die_increase_option': die_opt,
        }

        if existing_cov and not submit_request and not is_endorsement:
            for k, v in cov_fields.items():
                setattr(existing_cov, k, v)
            existing_cov.save()
            coverage = existing_cov
        else:
            coverage = Coverage.objects.create(signup=signup, mosque=selected, **cov_fields)

        building = selected.building.first()
        base_price = 0 if is_endorsement else (BaseCalculator().calculate(building) if building else 2000000)
        _, coverage_total = CoverageCalculator(base_price, coverage).calculate()
        final_total = int(base_price + coverage_total)

        insurance_id = None
        tracking_code = None
        if submit_request or is_endorsement:
            status = 'payment_completed' if is_endorsement else 'pending_review'
            insurance_id, tracking_code = _create_insurance_compat(
                signup=signup,
                coverage=coverage,
                status=status,
                premium_quote=final_total,
            )

        return JsonResponse(
            {
                'success': True,
                'coverageId': str(coverage.id),
                'insuranceId': str(insurance_id) if insurance_id else None,
                'trackingCode': str(tracking_code) if tracking_code else None,
                'premiumQuote': final_total,
                'message': 'پوشش‌های بیمه با موفقیت در پایگاه داده ذخیره شد.',
            }
        )

    endorsement_mode = request.GET.get('endorsement') == 'true'
    mains = MainRegistration.objects.filter(registration=signup)
    mosque_id = request.GET.get('mosque_id') or request.POST.get('mosque_id')
    selected = mains.filter(id=mosque_id).first() if mosque_id else mains.first()

    if not selected:
        messages.error(request, 'ابتدا اطلاعات مسجد را وارد نمایید')
        return redirect('mainform')

    data = get_all_data_for_main(selected)
    if not data:
        messages.error(request, 'ابتدا اطلاعات مسجد را تکمیل کنید')
        return redirect('mainform')

    building = selected.building.first()
    if not building:
        messages.error(request, 'اطلاعات ساختمان مسجد انتخاب‌شده تکمیل نشده است')
        return redirect(f'/account/buildform/?mosque_id={selected.id}')

    base_price = 0 if endorsement_mode else BaseCalculator().calculate(building)
    coverage_instance = Coverage.objects.filter(signup=signup, mosque=selected).last()

    active_policy, policy_lock_active, policy_lock_until = get_mosque_policy_lock(signup, selected)
    active_insurance = bool(active_policy)

    if active_policy and active_policy.issued_at and active_policy.status in ['issued', 'payment_completed']:
        if not active_policy.valid_until:
            active_policy.valid_until = active_policy.issued_at + timedelta(days=INSURANCE_LOCK_DAYS)
            active_policy.save(update_fields=['valid_until'])

    form_is_locked = active_insurance and not endorsement_mode

    if request.method == 'POST':
        if policy_lock_active and not endorsement_mode:
            messages.warning(
                request,
                'بیمه این مسجد در بازه 365 روزه فعال است؛ تا پایان این مدت فقط الحاقیه مجاز است .',
            )
            return redirect(f'/insurance/?mosque_id={selected.id}')

        if active_insurance and not endorsement_mode:
            messages.warning(
                request,
                'بیمه‌نامه فعال است. برای تغییر پوشش‌ها باید درخواست الحاقیه ثبت شود.',
            )
            return redirect(f'/insurance/?mosque_id={selected.id}')

        post_data = request.POST.copy()
        post_data['signup'] = str(signup.id)
        post_data['mosque'] = str(selected.id)

        form = Coverage_Form(
            post_data,
            instance=coverage_instance,
            signup=signup,
            mosque=selected,
            is_endorsement=form_is_locked,
        )
        if form.is_valid():
            coverage = form.save(commit=False)
            coverage.signup = signup
            coverage.mosque = selected
            coverage.pk = None
            coverage.save()

            if endorsement_mode:
                issued_at = timezone.now()
                _create_insurance_compat(
                    signup=signup,
                    coverage=coverage,
                    status='payment_completed',
                    issued_at=issued_at,
                    valid_until=issued_at + timedelta(days=365),
                    premium_quote=None,
                )
                messages.success(request, 'الحاقیه با موفقیت ثبت و برای پرداخت آماده شد')
                return redirect(f'/insurance/?mosque_id={selected.id}&endorsement=true')

            issued_at = timezone.now()
            _create_insurance_compat(
                signup=signup,
                coverage=coverage,
                status='issued',
                issued_at=issued_at,
                valid_until=issued_at + timedelta(days=365),
            )
            messages.success(request, 'بیمه نامه با موفقیت در صف صدور وارد گردید')
            return redirect(f'/insurance/?mosque_id={selected.id}')
    else:
        form = Coverage_Form(
            instance=coverage_instance,
            signup=signup,
            mosque=selected,
            is_endorsement=form_is_locked,
        )

    template = 'endorsement_edit.html' if endorsement_mode else 'showdata.html'
    return render(
        request,
        template,
        {
            'data': data,
            'form': form,
            'coverage_instance': coverage_instance,
            'is_endorsement': active_insurance if endorsement_mode else form_is_locked,
            'endorsement_mode': endorsement_mode,
            'base_price': 0 if endorsement_mode else base_price,
            'mains': mains,
            'selected': selected,
            'mosque_name': selected.mosque_name,
            'mosque_id': selected.id,
            'policy_lock_active': policy_lock_active,
            'policy_lock_until': policy_lock_until,
            'policy_lock_until_jalali': jalali_utils.to_jalali_date(policy_lock_until) if policy_lock_until else None,
            'active_policy': active_policy,
        },
    )


def request_endorsement(request):
    signup = get_signup_from_session(request)
    if not signup:
        messages.error(request, 'ابتدا وارد شوید!')
        return redirect('login')

    mosque_id = request.GET.get('mosque_id')
    if not mosque_id:
        messages.warning(request, 'هیچ مسجدی برای درخواست الحاقیه انتخاب نشده است.')
        return redirect('insurance')

    selected = MainRegistration.objects.filter(registration=signup, id=mosque_id).first()
    if not selected:
        messages.error(request, 'مسجد انتخابی پیدا نشد.')
        return redirect('mainform')

    request.session['endorsement_mosque_id'] = selected.id
    return redirect(f'/insurance/?mosque_id={selected.id}&endorsement=true')


def myinsurance(request):
    signup = get_signup_from_session(request)
    if not signup:
        messages.error(request, 'ابتدا وارد شوید!')
        return redirect('login')

    insurances = (
        Insurance.objects.filter(signup=signup)
        .select_related('coverage__mosque')
        .only('id', 'signup_id', 'coverage_id', 'status', 'premium_quote', 'issued_at', 'valid_until', 'created_at')
        .order_by('-created_at')
    )
    rows = []
    for insurance in insurances:
        mosque = insurance.coverage.mosque if insurance.coverage and insurance.coverage.mosque else None
        lock_until = None
        locked = False
        remaining_days = None

        if insurance.issued_at:
            lock_until = insurance.issued_at + timedelta(days=INSURANCE_LOCK_DAYS)
            locked = timezone.now() < lock_until
            remaining_days = max(0, (lock_until - timezone.now()).days)

        rows.append(
            {
                'insurance': insurance,
                'mosque': mosque,
                'lock_until': lock_until,
                'locked': locked,
                'remaining_days': remaining_days,
                'issued_at_jalali': jalali_utils.to_jalali_date(insurance.issued_at) if insurance.issued_at else None,
                'lock_until_jalali': jalali_utils.to_jalali_date(lock_until) if lock_until else None,
                'status_label': dict(Insurance.STATUS_CHOICES).get(insurance.status, insurance.status),
                'is_issued': insurance.status in ['issued', 'payment_completed'],
            }
        )

    return render(request, 'myinsurance.html', {'rows': rows})