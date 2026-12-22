import json
import re
from datetime import date, timedelta

from django.contrib import messages
from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import redirect, render
from django.utils import timezone

from Insurance.models import Insurance
from bimemasajed1.decorators import custom_login_required, is_json_request

from .forms import (
    BuildingInformation_form,
    LoginForm,
    MainRegistration_form,
    PersonInfo_form,
    SignupForm,
    TrusteesBoard_form,
)
from .models import (
    BuildingInformation,
    MainRegistration,
    OtpCode,
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)
from .otp_service import (
    OTP_COOLDOWN_SECONDS,
    OTP_TTL_SECONDS,
    is_valid_iran_mobile,
    issue_otp,
    mask_phone,
    normalize_phone,
    verify_otp,
)


_DIGIT_TRANSLATION = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')


def _normalize_digits(value):
    if value is None:
        return ''
    return str(value).translate(_DIGIT_TRANSLATION).strip()


def _parse_int(value, default=0, min_val=None, max_val=None):
    cleaned = re.sub(r'[^\d-]', '', _normalize_digits(value))
    try:
        parsed = int(cleaned)
    except (TypeError, ValueError):
        parsed = default
    if min_val is not None and parsed < min_val:
        parsed = min_val
    if max_val is not None and parsed > max_val:
        parsed = max_val
    return parsed


def _jalali_to_gregorian(jy, jm, jd):
    jy += 1595
    days = (
        -355668
        + (365 * jy)
        + ((jy // 33) * 8)
        + (((jy % 33) + 3) // 4)
        + jd
        + ((jm - 1) * 31 if jm < 7 else ((jm - 7) * 30) + 186)
    )
    gy = 400 * (days // 146097)
    days %= 146097
    if days > 36524:
        days -= 1
        gy += 100 * (days // 36524)
        days %= 36524
        if days >= 365:
            days += 1
    gy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        gy += (days - 1) // 365
        days = (days - 1) % 365
    gd = days + 1
    sal_a = [
        0,
        31,
        29 if ((gy % 4 == 0 and gy % 100 != 0) or (gy % 400 == 0)) else 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ]
    gm = 0
    while gm < 13 and gd > sal_a[gm]:
        gd -= sal_a[gm]
        gm += 1
    return date(gy, gm, gd)


def _parse_date(value, fallback=None):
    if fallback is None:
        fallback = date(1970, 1, 1)
    if not value:
        return fallback
    if isinstance(value, date):
        return value
    cleaned = _normalize_digits(value).replace('-', '/').replace('.', '/')
    parts = [p for p in cleaned.split('/') if p]
    if len(parts) == 3:
        try:
            y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
            if 1200 <= y <= 1500:
                return _jalali_to_gregorian(y, m, d)
            if 1900 <= y <= 2100:
                return date(y, m, d)
        except (TypeError, ValueError):
            return fallback
    return fallback


def _parse_json_body(request):
    try:
        raw = request.body.decode('utf-8') if request.body else '{}'
        return json.loads(raw or '{}')
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def _is_django_admin_username(username):
    if not username:
        return False
    try:
        from django.contrib.auth import get_user_model
        User = get_user_model()
        return User.objects.filter(username=username, is_staff=True).exists()
    except Exception:
        return username == 'admin'


def _serialize_user(signup_obj, phone=''):
    resolved_phone = getattr(signup_obj, 'phone', '') or phone or ''
    resolved_name = getattr(signup_obj, 'full_name', '') or signup_obj.username
    return {
        'id': str(signup_obj.id),
        'username': signup_obj.username,
        'fullName': resolved_name,
        'phone': resolved_phone,
        'isPhoneVerified': bool(getattr(signup_obj, 'is_phone_verified', False)),
        'email': signup_obj.email,
        'role': 'auditor' if _is_django_admin_username(signup_obj.username) else 'user',
    }


def mosque_has_active_policy(signup, mosque):
    if not signup or not mosque:
        return False
    return (
        Insurance.objects.filter(
            signup=signup,
            coverage__mosque=mosque,
            status__in=['issued', 'payment_completed'],
        )
        .exclude(issued_at__isnull=True)
        .filter(issued_at__gte=timezone.now() - timedelta(days=365))
        .only('id')
        .exists()
    )


def signin(request):
    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

        full_name = str(payload.get('fullName') or payload.get('full_name') or '').strip()
        username = str(payload.get('username') or '').strip()
        password = str(payload.get('password') or '').strip()
        phone = normalize_phone(payload.get('phone') or '')
        email = str(payload.get('email') or '').strip() or f'{username}@mosque.ir'

        if not full_name:
            return JsonResponse({'error': 'نام و نام خانوادگی نماینده مسجد الزامی است.'}, status=400)
        if not username:
            return JsonResponse({'error': 'نام کاربری الزامی است.'}, status=400)
        if len(username) > 20:
            return JsonResponse({'error': 'نام کاربری نباید بیشتر از ۲۰ کاراکتر باشد.'}, status=400)
        if not password or len(password) < 6:
            return JsonResponse({'error': 'رمز عبور الزامی است و باید حداقل ۶ کاراکتر باشد.'}, status=400)
        if not is_valid_iran_mobile(phone):
            return JsonResponse({'error': 'شماره تلفن همراه الزامی است و باید ۱۱ رقم و با ۰۹ شروع شود.'}, status=400)
        if Signup.objects.filter(username=username).exists():
            return JsonResponse({'error': 'این نام کاربری قبلاً ثبت شده است.'}, status=400)
        if Signup.objects.filter(phone=phone).exists():
            return JsonResponse({'error': 'این شماره تلفن همراه قبلاً در سامانه ثبت شده است.'}, status=400)
        if Signup.objects.filter(email=email).exists():
            return JsonResponse({'error': 'این ایمیل قبلاً ثبت شده است.'}, status=400)

        pending_payload = {
            'full_name': full_name,
            'username': username,
            'password_hash': make_password(password),
            'phone': phone,
            'email': email,
        }
        otp_obj, err, status_code = issue_otp(
            phone=phone,
            purpose='signup',
            user=None,
            username=username,
            payload=pending_payload,
        )
        if err:
            return JsonResponse({'error': err}, status=status_code)

        return JsonResponse(
            {
                'success': True,
                'requiresOtp': True,
                'phone': phone,
                'maskedPhone': mask_phone(phone),
                'expiresIn': OTP_TTL_SECONDS,
                'resendAfter': OTP_COOLDOWN_SECONDS,
                'csrfToken': get_token(request),
                'message': 'کد تأیید پیامکی به شماره تلفن همراه شما ارسال شد.',
            }
        )

    if request.session.get('is_logged_in', False):
        return redirect('home')

    if request.method == 'POST':
        form = SignupForm(request.POST)
        if form.is_valid():
            user = form.save(commit=False)
            user.password = make_password(form.cleaned_data['password'])
            user.save()
            return redirect('login')
    else:
        form = SignupForm()
    return render(request, 'signinpage.html', {'form': form})


def verify_signup_otp(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'متد مجاز نیست.'}, status=405)
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

    phone = normalize_phone(payload.get('phone') or '')
    code = str(payload.get('code') or '').strip()

    otp_obj, err, status_code = verify_otp(phone, 'signup', code)
    if err:
        return JsonResponse({'error': err}, status=status_code)

    try:
        pending = json.loads(otp_obj.payload_json or '{}')
    except ValueError:
        pending = {}

    username = str(pending.get('username') or '').strip()
    password_hash = str(pending.get('password_hash') or '').strip()
    full_name = str(pending.get('full_name') or '').strip()
    email = str(pending.get('email') or f'{username}@mosque.ir').strip()

    if not username or not password_hash:
        return JsonResponse({'error': 'اطلاعات ثبت‌نام منقضی شده است. لطفاً مجدداً ثبت‌نام کنید.'}, status=400)

    if Signup.objects.filter(username=username).exists() or Signup.objects.filter(phone=phone).exists():
        return JsonResponse({'error': 'این نام کاربری یا شماره موبایل قبلاً ثبت شده است.'}, status=400)

    try:
        user = Signup.objects.create(
            username=username,
            full_name=full_name,
            phone=phone,
            is_phone_verified=True,
            password=password_hash,
            email=email,
        )
    except IntegrityError:
        return JsonResponse({'error': 'نام کاربری، شماره موبایل یا ایمیل تکراری است.'}, status=400)

    otp_obj.user = user
    otp_obj.username = user.username
    otp_obj.save(update_fields=['user', 'username'])

    request.session['username'] = user.username
    request.session['is_logged_in'] = True
    return JsonResponse(
        {
            'success': True,
            'user': _serialize_user(user, phone=phone),
            'csrfToken': get_token(request),
            'message': 'شماره موبایل تأیید شد و ثبت‌نام شما با موفقیت انجام گردید.',
        }
    )


def send_otp(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'متد مجاز نیست.'}, status=405)
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

    phone = normalize_phone(payload.get('phone') or '')
    purpose = str(payload.get('purpose') or '').strip()
    if purpose not in ('login', 'reset_password'):
        return JsonResponse({'error': 'نوع درخواست کد تأیید نامعتبر است.'}, status=400)
    if not is_valid_iran_mobile(phone):
        return JsonResponse({'error': 'شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.'}, status=400)

    user = Signup.objects.filter(phone=phone).first()
    if not user:
        return JsonResponse({'error': 'حساب کاربری با این شماره تلفن همراه یافت نشد.'}, status=404)

    _, err, status_code = issue_otp(
        phone=phone,
        purpose=purpose,
        user=user,
        username=user.username,
    )
    if err:
        return JsonResponse({'error': err}, status=status_code)

    return JsonResponse(
        {
            'success': True,
            'phone': phone,
            'maskedPhone': mask_phone(phone),
            'expiresIn': OTP_TTL_SECONDS,
            'resendAfter': OTP_COOLDOWN_SECONDS,
            'message': 'کد تأیید پیامکی با موفقیت ارسال شد.',
        }
    )


def otp_login(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'متد مجاز نیست.'}, status=405)
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

    phone = normalize_phone(payload.get('phone') or '')
    code = str(payload.get('code') or '').strip()

    otp_obj, err, status_code = verify_otp(phone, 'login', code)
    if err:
        return JsonResponse({'error': err}, status=status_code)

    user = Signup.objects.filter(phone=phone).first()
    if not user:
        return JsonResponse({'error': 'حساب کاربری با این شماره یافت نشد.'}, status=404)

    if not user.is_phone_verified:
        user.is_phone_verified = True
        user.save(update_fields=['is_phone_verified'])

    otp_obj.user = user
    otp_obj.username = user.username
    otp_obj.save(update_fields=['user', 'username'])

    request.session['username'] = user.username
    request.session['is_logged_in'] = True
    first_mosque = MainRegistration.objects.filter(registration=user).first()
    return JsonResponse(
        {
            'success': True,
            'user': _serialize_user(user, phone=user.phone or (first_mosque.created_phone if first_mosque else '')),
            'csrfToken': get_token(request),
            'message': 'ورود با رمز یکبار مصرف با موفقیت انجام شد.',
        }
    )


def password_reset_confirm(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'متد مجاز نیست.'}, status=405)
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

    phone = normalize_phone(payload.get('phone') or '')
    code = str(payload.get('code') or '').strip()
    new_password = str(payload.get('newPassword') or payload.get('new_password') or '').strip()
    confirm_password = str(payload.get('confirmPassword') or payload.get('confirm_password') or '').strip()

    if len(new_password) < 6:
        return JsonResponse({'error': 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.'}, status=400)
    if confirm_password and new_password != confirm_password:
        return JsonResponse({'error': 'رمز عبور جدید و تکرار آن مطابقت ندارند.'}, status=400)

    otp_obj, err, status_code = verify_otp(phone, 'reset_password', code)
    if err:
        return JsonResponse({'error': err}, status=status_code)

    user = Signup.objects.filter(phone=phone).first()
    if not user:
        return JsonResponse({'error': 'حساب کاربری با این شماره یافت نشد.'}, status=404)

    user.password = make_password(new_password)
    if not user.is_phone_verified:
        user.is_phone_verified = True
        user.save(update_fields=['password', 'is_phone_verified'])
    else:
        user.save(update_fields=['password'])

    otp_obj.user = user
    otp_obj.username = user.username
    otp_obj.save(update_fields=['user', 'username'])

    return JsonResponse(
        {
            'success': True,
            'message': 'رمز عبور جدید با موفقیت ثبت شد. اکنون می‌توانید وارد شوید.',
        }
    )


def login(request):
    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده ارسالی نامعتبر است.'}, status=400)

        username = str(payload.get('username') or '').strip()
        password = str(payload.get('password') or '').strip()
        if not username or not password:
            return JsonResponse({'error': 'نام کاربری و رمز عبور الزامی است.'}, status=400)

        user = Signup.objects.filter(username=username).first()
        if not user:
            return JsonResponse({'error': 'نام کاربری یافت نشد. لطفاً ابتدا ثبت‌نام کنید.'}, status=404)

        if not check_password(password, user.password):
            return JsonResponse({'error': 'رمز عبور اشتباه است.'}, status=401)

        request.session['username'] = user.username
        request.session['is_logged_in'] = True
        first_mosque = MainRegistration.objects.filter(registration=user).first()
        return JsonResponse(
            {
                'success': True,
                'user': _serialize_user(user, phone=user.phone or (first_mosque.created_phone if first_mosque else '')),
                'csrfToken': get_token(request),
                'message': 'ورود با موفقیت انجام شد.',
            }
        )

    if request.session.get('is_logged_in', False):
        return redirect('home')

    form = LoginForm()
    if request.method == 'POST':
        form = LoginForm(request.POST)
        if form.is_valid():
            username = form.cleaned_data['username']
            password = form.cleaned_data['password']
            try:
                user = Signup.objects.get(username=username)
                if check_password(password, user.password):
                    request.session['username'] = username
                    request.session['is_logged_in'] = True
                    messages.success(request, 'با موفقیت وارد شدید')
                    next_url = request.GET.get('next', 'home')
                    return redirect(next_url)
                else:
                    messages.error(request, 'رمز عبور اشتباه است')
            except Signup.DoesNotExist:
                messages.error(request, 'نام کاربری وجود ندارد')
                return redirect('signin')
    return render(request, 'loginpage.html', {'form': form})


def logout(request):
    was_logged_in = request.session.get('is_logged_in', False)
    if was_logged_in:
        request.session.flush()
    if is_json_request(request):
        return JsonResponse({'success': True, 'message': 'با موفقیت خارج شدید.'})
    if was_logged_in:
        messages.success(request, 'با موفقیت خارج شدید')
    else:
        messages.info(request, 'شما قبلاً خارج شده‌اید')
    return redirect('login')


def get_signup_from_session(request):
    user = request.session.get('username')
    if user:
        signup = Signup.objects.filter(username=user).first()
        if signup:
            return signup
        if not is_json_request(request):
            messages.warning(request, 'کاربری شما یافت نشد، لطفاً دوباره وارد شوید')
        return None
    if not is_json_request(request):
        messages.warning(request, 'ابتدا وارد شوید!')
    return None


def save_data(request, getsignup, getform):
    if getform.is_valid():
        data = getform.save(commit=False)
        data.registration = getsignup
        data.save()
        messages.success(request, 'اطلاعات با موفقیت ثبت شد')
        return True
    messages.error(request, 'اطلاعات را صحیح وارد نمایید')
    return False


def MainRegistration_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        return redirect('login')

    mains = MainRegistration.objects.filter(registration=signup)

    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        target_id = payload.get('mosqueId') or payload.get('id')
        selected = None
        if target_id:
            try:
                selected = mains.filter(id=int(target_id)).first()
            except (TypeError, ValueError):
                selected = None

        if selected and mosque_has_active_policy(signup, selected):
            return JsonResponse(
                {
                    'error': 'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.'
                },
                status=403,
            )

        mosque_name = str(payload.get('mosque_name') or '').strip()[:50]
        if not mosque_name:
            return JsonResponse({'error': 'نام مسجد الزامی است.'}, status=400)

        mosque_code = _parse_int(payload.get('mosque_id'), default=1000, min_val=1)
        capacity = _parse_int(payload.get('mosque_Capacity'), default=100, min_val=10)
        postal_code = re.sub(r'\D', '', _normalize_digits(payload.get('mosque_postalcode') or ''))[:11]
        if len(postal_code) < 9:
            postal_code = postal_code.ljust(10, '0')
        address = str(payload.get('mosque_address') or '').strip()[:200] or 'ثبت نشده'
        mosque_phone = re.sub(r'\D', '', _normalize_digits(payload.get('mosque_phone') or ''))[:11]
        created_phone = re.sub(r'\D', '', _normalize_digits(payload.get('created_phone') or ''))[:11]
        if created_phone and len(created_phone) < 11:
            return JsonResponse({'error': 'در صورت وارد کردن شماره تلفن همراه نماینده، باید ۱۱ رقمی باشد.'}, status=400)

        try:
            if selected:
                selected.mosque_name = mosque_name
                selected.mosque_id = mosque_code
                selected.mosque_Capacity = capacity
                selected.mosque_postalcode = postal_code
                selected.mosque_address = address
                selected.mosque_phone = mosque_phone
                selected.created_phone = created_phone
                selected.save()
                obj = selected
            else:
                obj = MainRegistration.objects.create(
                    registration=signup,
                    mosque_name=mosque_name,
                    mosque_id=mosque_code,
                    mosque_Capacity=capacity,
                    mosque_postalcode=postal_code,
                    mosque_address=address,
                    mosque_phone=mosque_phone,
                    created_phone=created_phone,
                )
        except IntegrityError:
            return JsonResponse(
                {'error': 'این شماره تلفن همراه قبلاً برای مسجد دیگری ثبت شده است.'},
                status=400,
            )

        return JsonResponse(
            {
                'success': True,
                'mosqueId': str(obj.id),
                'mosque_id': str(obj.mosque_id),
                'message': 'اطلاعات مسجد با موفقیت در پایگاه داده ذخیره شد.',
            }
        )

    mosque_id = request.GET.get('mosque_id')
    selected = None
    if mosque_id:
        selected = mains.filter(id=mosque_id).first()

    has_active_policy = bool(selected and mosque_has_active_policy(signup, selected))
    editing = request.GET.get('edit') == 'true'
    is_new = request.GET.get('new') == 'true'

    if (
        selected
        and mosque_has_active_policy(signup, selected)
        and editing
        and not request.GET.get('endorsement') == 'true'
    ):
        messages.warning(
            request,
            'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.',
        )
        return redirect(f'/insurance/request-endorsement/?mosque_id={selected.id}')

    if request.method == 'POST':
        form = MainRegistration_form(request.POST, instance=selected)
        if form.is_valid():
            obj = form.save(commit=False)
            obj.registration = signup
            obj.save()
            messages.success(request, 'اطلاعات مسجد با موفقیت ذخیره شد')
            return redirect(f'/account/personform/?mosque_id={obj.id}')
        else:
            messages.error(request, 'فرم معتبر نیست، لطفاً مقادیر را بررسی کنید.')
    else:
        form = MainRegistration_form(instance=selected)
        if selected and not editing:
            for field in form.fields.values():
                field.widget.attrs['disabled'] = 'disabled'

    return render(
        request,
        'mainform.html',
        {
            'form': form,
            'signup': signup,
            'editing': editing,
            'mains': mains,
            'selected': selected,
            'is_new': is_new,
            'has_active_policy': has_active_policy,
        },
    )


@custom_login_required
def PersonInfo_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        mosque_id = payload.get('mosqueId') or payload.get('mosque_id')
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first() if mosque_id else None
        if not main_reg:
            return JsonResponse({'error': 'ابتدا اطلاعات مسجد را وارد نمایید.'}, status=400)

        if mosque_has_active_policy(signup, main_reg):
            return JsonResponse(
                {'error': 'بدلیل داشتن بیمه نامه فعال امکان ویرایش مستقیم وجود ندارد.'},
                status=403,
            )

        persons_list = payload.get('persons')
        if not isinstance(persons_list, list):
            persons_list = []

        PersonInfo.objects.filter(registration=main_reg).delete()
        for idx, item in enumerate(persons_list, start=1):
            if not isinstance(item, dict):
                continue
            fullname = str(item.get('fullname_servan') or '').strip()[:30]
            role = str(item.get('person_role') or 'خادم').strip()[:60]
            if not fullname:
                continue
            PersonInfo.objects.create(
                registration=main_reg,
                servan_number=_parse_int(item.get('servan_number'), default=idx, min_val=1),
                fullname_servan=fullname,
                person_role=role,
            )

        return JsonResponse({'success': True, 'message': 'مشخصات خادمین با موفقیت ذخیره شد.'})

    mosque_id = request.GET.get('mosque_id') or request.POST.get('mosque_id')
    if mosque_id:
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first()
    else:
        main_reg = MainRegistration.objects.filter(registration=signup).first()
    mains = MainRegistration.objects.filter(registration=signup)
    selected = mains.filter(id=mosque_id).first() if mosque_id else None
    has_active_policy = bool(selected and mosque_has_active_policy(signup, selected))

    if not main_reg:
        messages.error(request, 'ابتدا فرم اطلاعات اصلی مسجد را تکمیل کنید.')
        return redirect('/account/mainform/')

    editing = request.GET.get('edit') == 'true'

    if (
        selected
        and mosque_has_active_policy(signup, selected)
        and request.GET.get('edit') == 'true'
        and not request.GET.get('endorsement') == 'true'
    ):
        messages.warning(
            request,
            'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.',
        )
        return redirect(f'/insurance/request-endorsement/?mosque_id={selected.id}')

    if request.method == 'POST':
        data = PersonInfo.objects.filter(registration=main_reg).first()
        form = PersonInfo_form(request.POST, instance=data)
        if form.is_valid():
            person_obj = form.save(commit=False)
            person_obj.registration = main_reg
            person_obj.save()
            messages.success(request, 'اطلاعات خادمین ذخیره شد')
            return redirect(f'/account/buildform/?mosque_id={main_reg.id}')
    else:
        data = PersonInfo.objects.filter(registration=main_reg).first()
        form = PersonInfo_form(instance=data)
        if not editing:
            for field in form.fields.values():
                field.widget.attrs['disabled'] = 'disabled'

    return render(
        request,
        'personform.html',
        {
            'form': form,
            'signup': signup,
            'editing': editing,
            'mosque_id': main_reg.id if main_reg else None,
            'mosque_name': main_reg.mosque_name if main_reg else None,
            'mains': mains,
            'selected': selected,
            'has_active_policy': has_active_policy,
        },
    )


@custom_login_required
def BuildingInformation_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        mosque_id = payload.get('mosqueId') or payload.get('mosque_id')
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first() if mosque_id else None
        if not main_reg:
            return JsonResponse({'error': 'ابتدا اطلاعات مسجد را وارد نمایید.'}, status=400)

        if mosque_has_active_policy(signup, main_reg):
            return JsonResponse(
                {'error': 'بدلیل داشتن بیمه نامه فعال امکان ویرایش مستقیم وجود ندارد.'},
                status=403,
            )

        total_land = _parse_int(payload.get('total_land_area'), default=500, min_val=50, max_val=10000)
        total_building = _parse_int(payload.get('total_bulding_area'), default=400, min_val=50, max_val=10000)
        meterage = _parse_int(payload.get('structure_meterage'), default=total_building, min_val=40, max_val=10000)
        age = _parse_int(payload.get('structure_age'), default=10, min_val=0, max_val=60)
        user_type = str(payload.get('user_type') or 'مذهبی و عبادی').strip()[:25]
        structure_type = str(payload.get('structure_type') or 'اسکلت بتنی').strip()[:25]

        existing = BuildingInformation.objects.filter(registration=main_reg).first()
        if existing:
            existing.total_land_area = total_land
            existing.total_bulding_area = total_building
            existing.user_type = user_type
            existing.structure_type = structure_type
            existing.structure_age = age
            existing.structure_meterage = meterage
            existing.save()
        else:
            BuildingInformation.objects.create(
                registration=main_reg,
                total_land_area=total_land,
                total_bulding_area=total_building,
                user_type=user_type,
                structure_type=structure_type,
                structure_age=age,
                structure_meterage=meterage,
            )

        return JsonResponse({'success': True, 'message': 'اطلاعات ساختمان و زیربنا با موفقیت ذخیره شد.'})

    mosque_id = request.GET.get('mosque_id') or request.POST.get('mosque_id')
    if mosque_id:
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first()
    else:
        main_reg = MainRegistration.objects.filter(registration=signup).first()
    mains = MainRegistration.objects.filter(registration=signup)
    selected = mains.filter(id=mosque_id).first() if mosque_id else None
    has_active_policy = bool(selected and mosque_has_active_policy(signup, selected))

    if not main_reg:
        messages.error(request, 'ابتدا فرم اطلاعات اصلی مسجد را تکمیل کنید.')
        return redirect('/account/mainform/')

    editing = request.GET.get('edit') == 'true'

    if (
        selected
        and mosque_has_active_policy(signup, selected)
        and request.GET.get('edit') == 'true'
        and not request.GET.get('endorsement') == 'true'
    ):
        messages.warning(
            request,
            'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.',
        )
        return redirect(f'/insurance/request-endorsement/?mosque_id={selected.id}')

    if request.method == 'POST':
        data = BuildingInformation.objects.filter(registration=main_reg).first()
        form = BuildingInformation_form(request.POST, instance=data)
        if form.is_valid():
            bldg_obj = form.save(commit=False)
            bldg_obj.registration = main_reg
            bldg_obj.save()
            messages.success(request, 'اطلاعات ساختمان ذخیره شد')
            return redirect(f'/account/boardform/?mosque_id={main_reg.id}')
    else:
        data = BuildingInformation.objects.filter(registration=main_reg).first()
        form = BuildingInformation_form(instance=data)
        if not editing:
            for field in form.fields.values():
                field.widget.attrs['disabled'] = 'disabled'

    return render(
        request,
        'buildingform.html',
        {
            'form': form,
            'signup': signup,
            'editing': editing,
            'mosque_id': main_reg.id if main_reg else None,
            'mosque_name': main_reg.mosque_name if main_reg else None,
            'mains': mains,
            'selected': selected,
            'has_active_policy': has_active_policy,
        },
    )


@custom_login_required
def trusteesboard_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        mosque_id = payload.get('mosqueId') or payload.get('mosque_id')
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first() if mosque_id else None
        if not main_reg:
            return JsonResponse({'error': 'ابتدا اطلاعات مسجد را وارد نمایید.'}, status=400)

        if mosque_has_active_policy(signup, main_reg):
            return JsonResponse(
                {'error': 'بدلیل داشتن بیمه نامه فعال امکان ویرایش مستقیم وجود ندارد.'},
                status=403,
            )

        num_members = _parse_int(payload.get('number_TrusteesBoard'), default=5, min_val=1, max_val=15)
        boss_fullname = str(payload.get('boss_fullname') or '').strip()
        boss_nationalcode = re.sub(r'\D', '', _normalize_digits(payload.get('boss_nationalcode') or ''))[:10]
        boss_phone = re.sub(r'\D', '', _normalize_digits(payload.get('boss_phone') or ''))[:11]
        boss_birthday = _parse_date(payload.get('boss_birthday'))

        secretary_fullname = str(payload.get('secretary_fullname') or '').strip()
        secretary_nationalcode = re.sub(r'\D', '', _normalize_digits(payload.get('secretary_nationalcode') or ''))[:10]
        secretary_phone = re.sub(r'\D', '', _normalize_digits(payload.get('secretary_phone') or ''))[:11]
        secretary_birthday = _parse_date(payload.get('secretary_birthday'))

        existing = TrusteesBoard.objects.filter(registration=main_reg).first()
        if existing:
            existing.number_TrusteesBoard = num_members
            existing.boss_fullname = boss_fullname
            existing.boss_nationalcode = boss_nationalcode
            existing.boss_phone = boss_phone
            existing.boss_birthday = boss_birthday
            existing.secretary_fullname = secretary_fullname
            existing.secretary_nationalcode = secretary_nationalcode
            existing.secretary_phone = secretary_phone
            existing.secretary_birthday = secretary_birthday
            existing.save()
        else:
            TrusteesBoard.objects.create(
                registration=main_reg,
                number_TrusteesBoard=num_members,
                boss_fullname=boss_fullname,
                boss_nationalcode=boss_nationalcode,
                boss_phone=boss_phone,
                boss_birthday=boss_birthday,
                secretary_fullname=secretary_fullname,
                secretary_nationalcode=secretary_nationalcode,
                secretary_phone=secretary_phone,
                secretary_birthday=secretary_birthday,
            )

        return JsonResponse({'success': True, 'message': 'اطلاعات هیأت امنا با موفقیت ذخیره شد.'})

    mosque_id = request.GET.get('mosque_id') or request.POST.get('mosque_id')
    if mosque_id:
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first()
    else:
        main_reg = MainRegistration.objects.filter(registration=signup).first()
    mains = MainRegistration.objects.filter(registration=signup)
    selected = mains.filter(id=mosque_id).first() if mosque_id else None
    has_active_policy = bool(selected and mosque_has_active_policy(signup, selected))
    if not main_reg:
        messages.error(request, 'ابتدا فرم اطلاعات اصلی مسجد را تکمیل کنید.')
        return redirect('/account/mainform/')

    editing = request.GET.get('edit') == 'true'

    if (
        selected
        and mosque_has_active_policy(signup, selected)
        and request.GET.get('edit') == 'true'
        and not request.GET.get('endorsement') == 'true'
    ):
        messages.warning(
            request,
            'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.',
        )
        return redirect(f'/insurance/request-endorsement/?mosque_id={selected.id}')

    if request.method == 'POST':
        data = TrusteesBoard.objects.filter(registration=main_reg).first()
        form = TrusteesBoard_form(request.POST, instance=data)
        if form.is_valid():
            trustees = form.save(commit=False)
            trustees.registration = main_reg
            trustees.save()
            messages.success(request, 'اطلاعات هیأت امنا ذخیره شد')
            return redirect(f'/account/questionform/?mosque_id={main_reg.id}')
    else:
        data = TrusteesBoard.objects.filter(registration=main_reg).first()
        form = TrusteesBoard_form(instance=data)
        if not editing:
            for field in form.fields.values():
                field.widget.attrs['disabled'] = 'disabled'

    return render(
        request,
        'boardform.html',
        {
            'form': form,
            'signup': signup,
            'editing': editing,
            'mosque_id': main_reg.id if main_reg else None,
            'mosque_name': main_reg.mosque_name if main_reg else None,
            'mains': mains,
            'selected': selected,
            'has_active_policy': has_active_policy,
        },
    )


@custom_login_required
def question_view(request):
    signup = get_signup_from_session(request)
    if not signup:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        payload = _parse_json_body(request)
        if payload is None:
            return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

        mosque_id = payload.get('mosqueId') or payload.get('mosque_id')
        main_reg = MainRegistration.objects.filter(registration=signup, id=mosque_id).first() if mosque_id else None
        if not main_reg:
            return JsonResponse({'error': 'ابتدا اطلاعات مسجد را وارد نمایید.'}, status=400)

        if mosque_has_active_policy(signup, main_reg):
            return JsonResponse(
                {'error': 'بدلیل داشتن بیمه نامه فعال امکان ویرایش مستقیم وجود ندارد.'},
                status=403,
            )

        existing = question.objects.filter(registration=main_reg).first()
        if existing:
            existing.bimeHavades = bool(payload.get('bimeHavades', False))
            existing.dakhelRahn = bool(payload.get('dakhelRahn', False))
            existing.dakhelVagozar = bool(payload.get('dakhelVagozar', False))
            existing.kharejMalek = bool(payload.get('kharejMalek', False))
            existing.save()
        else:
            question.objects.create(
                registration=main_reg,
                bimeHavades=bool(payload.get('bimeHavades', False)),
                dakhelRahn=bool(payload.get('dakhelRahn', False)),
                dakhelVagozar=bool(payload.get('dakhelVagozar', False)),
                kharejMalek=bool(payload.get('kharejMalek', False)),
            )

        return JsonResponse({'success': True, 'message': 'پرسشنامه ایمنی مسجد با موفقیت ذخیره شد.'})

    mosque_id = request.GET.get('mosque_id')
    if mosque_id:
        return redirect(f'/insurance/?mosque_id={mosque_id}')
    return redirect('/account/mainform/')
