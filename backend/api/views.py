# api/views.py

import json
import os
import random

from django.conf import settings
from django.db import connection
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView
import requests

import jalali_utils
from forms.models import (
    BuildingInformation,
    MainRegistration,
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)
from Insurance.models import Coverage, EndorsementRequest, Insurance, LoginAnnouncement, LoginBanner
from payment.models import Payment


def csrf_token_view(request):
    return JsonResponse({'csrfToken': get_token(request)})


def banners_view(request):
    banners = []
    try:
        for b in LoginBanner.objects.filter(is_active=True).order_by('order', '-created_at'):
            if not b.image:
                continue
            banners.append(
                {
                    'id': str(b.id),
                    'title': b.title,
                    'image_url': b.image.url,
                    'link': b.link or '',
                    'order': int(b.order or 0),
                }
            )
    except Exception:
        banners = []
    return JsonResponse({'banners': banners})


def announcements_view(request):
    announcements = []
    try:
        for item in LoginAnnouncement.objects.filter(is_active=True).order_by('order', '-created_at'):
            text = ' '.join((item.text or '').splitlines()).strip()
            if not text:
                continue
            announcements.append(
                {
                    'id': str(item.id),
                    'text': text,
                    'order': int(item.order or 0),
                }
            )
    except Exception:
        announcements = []
    return JsonResponse({'announcements': announcements})


def user_data_view(request):
    if not request.session.get('is_logged_in', False):
        return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)

    username = request.session.get('username')
    user = Signup.objects.filter(username=username).first() if username else None
    if not user:
        return JsonResponse({'error': 'نشست کاربری معتبر نیست.'}, status=401)

    mosque_rows = list(MainRegistration.objects.filter(registration=user).order_by('-id'))
    mosques = []
    persons_map = {}
    buildings_map = {}
    trustees_map = {}
    questionnaires_map = {}
    coverages_map = {}

    for m in mosque_rows:
        mid = str(m.id)
        mosques.append(
            {
                'id': mid,
                'mosque_name': m.mosque_name,
                'mosque_id': str(m.mosque_id),
                'mosque_Capacity': int(m.mosque_Capacity or 0),
                'mosque_postalcode': m.mosque_postalcode or '',
                'mosque_address': m.mosque_address or '',
                'mosque_phone': m.mosque_phone or '',
                'created_phone': m.created_phone or '',
                'province': 'تهران',
                'city': 'تهران',
                'create_date': jalali_utils.to_jalali_date(m.create_date) if m.create_date else '',
            }
        )

        p_rows = PersonInfo.objects.filter(registration=m).order_by('id')
        persons_map[mid] = [
            {
                'id': str(p.id),
                'servan_number': int(p.servan_number or 1),
                'fullname_servan': p.fullname_servan or '',
                'person_role': p.person_role or 'خادم',
            }
            for p in p_rows
        ]

        b_row = BuildingInformation.objects.filter(registration=m).order_by('-id').first()
        if b_row:
            buildings_map[mid] = {
                'total_land_area': int(b_row.total_land_area or 0),
                'total_bulding_area': int(b_row.total_bulding_area or 0),
                'user_type': b_row.user_type or 'مذهبی و عبادی',
                'structure_type': b_row.structure_type or 'اسکلت بتنی',
                'structure_age': int(b_row.structure_age or 0),
                'structure_meterage': int(b_row.structure_meterage or b_row.total_bulding_area or 0),
            }

        t_row = TrusteesBoard.objects.filter(registration=m).order_by('-id').first()
        if t_row:
            trustees_map[mid] = {
                'number_TrusteesBoard': int(t_row.number_TrusteesBoard or 5),
                'boss_fullname': t_row.boss_fullname or '',
                'boss_nationalcode': t_row.boss_nationalcode or '',
                'boss_phone': t_row.boss_phone or '',
                'boss_birthday': jalali_utils.to_jalali_date(t_row.boss_birthday) if t_row.boss_birthday else '',
                'secretary_fullname': t_row.secretary_fullname or '',
                'secretary_nationalcode': t_row.secretary_nationalcode or '',
                'secretary_phone': t_row.secretary_phone or '',
                'secretary_birthday': (
                    jalali_utils.to_jalali_date(t_row.secretary_birthday) if t_row.secretary_birthday else ''
                ),
            }

        q_row = question.objects.filter(registration=m).order_by('-id').first()
        if q_row:
            questionnaires_map[mid] = {
                'bimeHavades': bool(q_row.bimeHavades),
                'dakhelRahn': bool(q_row.dakhelRahn),
                'dakhelVagozar': bool(q_row.dakhelVagozar),
                'kharejMalek': bool(q_row.kharejMalek),
                'fireExtinguishers': True,
                'emergencyExit': True,
            }

        cov_row = Coverage.objects.filter(signup=user, mosque=m).order_by('-id').first()
        if cov_row:
            coverages_map[mid] = {
                'vahanele_motori': bool(cov_row.vahanele_motori),
                'hazine_pezezhki': bool(cov_row.hazine_pezezhki),
                'jange_az_sanavi': bool(cov_row.jange_az_sanavi),
                'masouliat_ashkhas_sevom': bool(cov_row.masouliat_ashkhas_sevom),
                'tedad_diyat': bool(cov_row.tedad_diyat),
                'masouliat_mojri': bool(cov_row.masouliat_mojri),
                'tabareh_66': bool(cov_row.tabareh_66),
                'tabareh_66_person': float(cov_row.tabareh_66_person or 0),
                'tabareh_66_total': float(cov_row.tabareh_66_total or 0),
                'mamooriat_kharej': bool(cov_row.mamooriat_kharej),
                'mamooriat_kharej_person': float(cov_row.mamooriat_kharej_person or 0),
                'mamooriat_kharej_total': float(cov_row.mamooriat_kharej_total or 0),
                'gharamat_roozane': bool(cov_row.gharamat_roozane),
                'gharamat_roozane_person': float(cov_row.gharamat_roozane_person or 0),
                'gharamat_roozane_total': float(cov_row.gharamat_roozane_total or 0),
                'hazine_kargoshay': bool(cov_row.hazine_kargoshay),
                'hazine_kargoshay_person': float(cov_row.hazine_kargoshay_person or 0),
                'hazine_kargoshay_total': float(cov_row.hazine_kargoshay_total or 0),
                'die_increase': bool(cov_row.die_increase),
                'die_increase_option': cov_row.die_increase_option or '2',
            }

    # Inspect actual columns so pre-0009 databases still return insurances safely
    raw_insurances = []
    try:
        with connection.cursor() as cursor:
            desc = connection.introspection.get_table_description(cursor, Insurance._meta.db_table)
            ins_cols = {col.name for col in desc}
            extra_select = []
            if 'tracking_code' in ins_cols:
                extra_select.append('ins.tracking_code')
            else:
                extra_select.append('NULL AS tracking_code')

            cursor.execute(
                f'SELECT ins.id, ins.signup_id, ins.coverage_id, ins.premium_quote, ins.status, '
                f'ins.policy_image, ins.created_at, ins.issued_at, ins.valid_until, '
                f'{", ".join(extra_select)}, cov.mosque_id AS cov_mosque_id '
                f'FROM "{Insurance._meta.db_table}" ins '
                f'LEFT JOIN "{Coverage._meta.db_table}" cov ON ins.coverage_id = cov.id '
                f'WHERE ins.signup_id = %s ORDER BY ins.id DESC',
                [user.id],
            )
            col_names = [c[0] for c in cursor.description]
            for row in cursor.fetchall():
                item = dict(zip(col_names, row))
                for dt_key in ('created_at', 'issued_at', 'valid_until'):
                    if item.get(dt_key) is not None:
                        item[dt_key] = str(item[dt_key])
                raw_policy_file = str(item.get('policy_image') or '').strip()
                if raw_policy_file:
                    item['policy_file_name'] = os.path.basename(raw_policy_file)
                    if not (
                        raw_policy_file.startswith('/')
                        or raw_policy_file.startswith('http://')
                        or raw_policy_file.startswith('https://')
                    ):
                        media_url = getattr(settings, 'MEDIA_URL', '/media/') or '/media/'
                        item['policy_image'] = f"{media_url.rstrip('/')}/{raw_policy_file.lstrip('/')}"
                else:
                    item['policy_file_name'] = ''
                raw_insurances.append(item)
    except Exception:
        raw_insurances = []

    is_admin_user = False
    try:
        from django.contrib.auth import get_user_model
        is_admin_user = get_user_model().objects.filter(username=user.username, is_staff=True).exists()
    except Exception:
        is_admin_user = user.username == 'admin'

    return JsonResponse(
        {
            'user': {
                'id': str(user.id),
                'username': user.username,
                'email': user.email,
                'phone': mosque_rows[0].created_phone if mosque_rows else '',
                'fullName': user.username,
                'role': 'auditor' if is_admin_user else 'user',
            },
            'mosques': mosques,
            'persons': persons_map,
            'buildings': buildings_map,
            'trustees': trustees_map,
            'questionnaires': questionnaires_map,
            'coverages': coverages_map,
            'rawInsurances': raw_insurances,
        }
    )


def endorsement_pay_view(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'روش درخواست نامعتبر است.'}, status=405)
    if not request.session.get('is_logged_in', False):
        return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)

    username = request.session.get('username')
    user = Signup.objects.filter(username=username).first() if username else None
    if not user:
        return JsonResponse({'error': 'نشست کاربری معتبر نیست.'}, status=401)

    try:
        payload = json.loads((request.body.decode('utf-8') if request.body else '{}') or '{}')
    except (UnicodeDecodeError, json.JSONDecodeError):
        return JsonResponse({'error': 'ساختار داده نامعتبر است.'}, status=400)

    end_id = payload.get('endorsementId')
    if not end_id:
        return JsonResponse({'error': 'شناسه الحاقیه الزامی است.'}, status=400)

    try:
        end_obj = EndorsementRequest.objects.filter(id=int(end_id), requested_by=user).first()
    except Exception:
        end_obj = None

    if not end_obj:
        return JsonResponse({'error': 'درخواست الحاقیه یافت نشد.'}, status=404)

    ref_id = f'SHAP-END-{random.randint(1000000, 9999999)}'
    authority = f'A000000000000000000000000000{random.randint(100000, 999999)}'
    Payment.objects.create(
        insurance_data_id=end_obj.insurance_id,
        amount=max(0, int(end_obj.premium_difference or 0)),
        status='paid',
        authority=authority,
        ref_id=ref_id,
    )
    end_obj.reviewed_at = timezone.now()
    end_obj.save(update_fields=['reviewed_at'])
    return JsonResponse({'success': True, 'refId': ref_id, 'authority': authority})


class RequestQuoteAPIView(APIView):

    def post(self, request):

        mosque_code = request.data.get("mosque_id")

        if not mosque_code:
            return Response(
                {"error": "mosque_id الزامی است"},
                status=400
            )

        # 1. گرفتن مسجد از روی mosque_id
        try:
            mosque = MainRegistration.objects.get(mosque_id=mosque_code)
        except MainRegistration.DoesNotExist:
            return Response(
                {"error": "مسجد پیدا نشد"},
                status=404
            )

        # 2. گرفتن signup از مسجد
        signup = mosque.registration

        # 3. گرفتن coverage مربوط به همین مسجد
        coverage = Coverage.objects.filter(signup=signup, mosque=mosque).last()
        if not coverage:
            return Response({"error": "Coverage برای این مسجد یافت نشد"}, status=404)

        # 4. ایجاد رکورد بیمه جدید برای این درخواست
        # فقط وضعیت‌های واقعی حفظ می‌شوند. در آینده پس از پرداخت موفق، اینجا به payment_completed و سپس issued تغییر می‌کند.
        insurance = Insurance.objects.create(signup=signup, coverage=coverage, status='payment_completed')

        # 5. ساخت payload ساده (فعلاً بدون serializer)
        payload = {
            "mosque": {
                "mosque_id": mosque.mosque_id,
                "mosque_name": mosque.mosque_name,
                "capacity": mosque.mosque_Capacity,
                "postalcode": mosque.mosque_postalcode,
                "address": mosque.mosque_address,
                "phone": mosque.mosque_phone,
                "created_phone": mosque.created_phone,
                #"create_date": mosque.create_date.isoformat(),
            },

            "persons": [
                {
                    "servan_number": p.servan_number,
                    "fullname_servan": p.fullname_servan,
                    "person_role": p.person_role,
                }
                for p in mosque.persons.all()
            ],

            "building": [
                {
                    "total_land_area": b.total_land_area,
                    "total_bulding_area": b.total_bulding_area,
                    "user_type": b.user_type,
                    "structure_type": b.structure_type,
                    "structure_age": b.structure_age,
                    "structure_meterage": b.structure_meterage,
                }
                for b in mosque.building.all()
            ],

            "trustees_board": [
                {
                    "number_TrusteesBoard": t.number_TrusteesBoard,
                    "boss_fullname": t.boss_fullname,
                    "boss_nationalcode": t.boss_nationalcode,
                    "boss_phone": t.boss_phone,
                    "boss_birthday": t.boss_birthday.isoformat(),
                    "secretary_fullname": t.secretary_fullname,
                    "secretary_nationalcode": t.secretary_nationalcode,
                    "secretary_phone": t.secretary_phone,
                    "secretary_birthday": t.secretary_birthday.isoformat(),
                }
                for t in mosque.TrusteesBoard.all()
            ],

            "timestamp": timezone.now().isoformat(),
        }
        # 6. ارسال به API بیمه (Mock)
        try:
            response = requests.post( #خط 86 حذف گردد
                "http://localhost:8800/api/get-quote/",
                json=payload,
                timeout=10
            )

            if response.status_code != 200:
                return Response(
                    {
                        "error": "خطا در دریافت نرخ",
                        "detail": response.text
                    },
                    status=400
                )

            quote_data = response.json()

        except requests.RequestException:
            return Response(payload)
            #کار با api خط 86 حذف گردد
            return Response(
                {"error": "سرویس بیمه در دسترس نیست"},
                status=502
            )

        # 7. ذخیره نتیجه
        insurance.premium_quote = quote_data.get("premium_amount", 5795000)
        insurance.status = "approved"
        insurance.quote_received_at = timezone.now()
        insurance.save()

        # 8. پاسخ نهایی
        return Response({
            "success": True,
            "tracking_code": insurance.tracking_code,
            "status": insurance.status,
            "status_display": insurance.get_status_display(),
            "premium_amount": insurance.premium_quote,
            "currency": "تومان",
            "valid_until": insurance.valid_until_jalali,
            "insurance_id": insurance.id,
            "next_step": "payment"
        })


class InsuranceTrackingAPIView(APIView):
    """
    پیاده‌سازی سیستمی برای پیگیری وضعیت درخواست‌های بیمه:
    وضعیت‌ها: 'در انتظار بررسی'، 'نیاز به اصلاح مدارک'، 'تأیید شده'، 'پرداخت شده'، 'بیمه‌نامه فعال'
    """
    def get(self, request):
        tracking_code = request.query_params.get("tracking_code")
        mosque_id = request.query_params.get("mosque_id")

        queryset = Insurance.objects.all()
        if tracking_code:
            queryset = queryset.filter(tracking_code=tracking_code)
        elif mosque_id:
            try:
                mosque = MainRegistration.objects.get(mosque_id=mosque_id)
                queryset = queryset.filter(coverage__mosque=mosque)
            except MainRegistration.DoesNotExist:
                return Response({"error": "مسجد با این کد یافت نشد"}, status=404)

        from .serializers import InsuranceSerializer
        serializer = InsuranceSerializer(queryset, many=True)
        return Response({
            "count": queryset.count(),
            "results": serializer.data
        })


class InsuranceDocumentUploadAPIView(APIView):
    """
    افزودن قابلیت بارگذاری مدارک برای درخواست‌های بیمه:
    اسناد مسجد، مدارک شناسایی، وقف‌نامه و تصاویر ایمنی
    """
    def post(self, request, insurance_id):
        try:
            insurance = Insurance.objects.get(id=insurance_id)
        except Insurance.DoesNotExist:
            return Response({"error": "درخواست بیمه یافت نشد"}, status=404)

        from Insurance.models import InsuranceDocument
        from .serializers import InsuranceDocumentSerializer

        name = request.data.get("name", "مدرک جدید")
        doc_type = request.data.get("doc_type", "mosque_deed")
        file_obj = request.FILES.get("file")
        file_size = request.data.get("file_size", "۱.۵ مگابایت")

        document = InsuranceDocument.objects.create(
            insurance=insurance,
            name=name,
            doc_type=doc_type,
            file=file_obj,
            file_size=file_size,
            status='pending'
        )

        # ارسال خودکار اعلان پیامکی و سیستمی به کاربر
        from Insurance.models import Notification
        Notification.objects.create(
            user=insurance.signup,
            insurance=insurance,
            title="بارگذاری مدرک در پرونده بیمه",
            message=f"مدرک «{name}» به پرونده {insurance.tracking_code} ضمیمه شد و در صف ارزیابی قرار گرفت.",
            notif_type="system",
            channel="in_app"
        )

        serializer = InsuranceDocumentSerializer(document)
        return Response({
            "success": True,
            "message": "مدرک با موفقیت بارگذاری و به پرونده ضمیمه شد.",
            "document": serializer.data
        }, status=201)

    def get(self, request, insurance_id):
        try:
            insurance = Insurance.objects.get(id=insurance_id)
        except Insurance.DoesNotExist:
            return Response({"error": "درخواست بیمه یافت نشد"}, status=404)

        from .serializers import InsuranceDocumentSerializer
        docs = insurance.documents.all()
        serializer = InsuranceDocumentSerializer(docs, many=True)
        return Response(serializer.data)


class NotificationAPIView(APIView):
    """
    سیستم اعلان و اطلاع‌رسانی به کاربران از طریق پیامک و ایمیل:
    - تغییر وضعیت درخواست بیمه
    - یادآوری انقضای بیمه‌نامه
    - پیشنهادات و طرح‌های ویژه
    """
    def get(self, request):
        user_id = request.query_params.get("user_id")
        from Insurance.models import Notification
        from .serializers import NotificationSerializer

        queryset = Notification.objects.all()
        if user_id:
            queryset = queryset.filter(user_id=user_id)

        serializer = NotificationSerializer(queryset, many=True)
        return Response(serializer.data)

    def post(self, request):
        from Insurance.models import Notification
        from forms.models import Signup
        from .serializers import NotificationSerializer

        user_id = request.data.get("user_id")
        insurance_id = request.data.get("insurance_id")
        title = request.data.get("title")
        message = request.data.get("message")
        notif_type = request.data.get("notif_type", "status_change")
        channel = request.data.get("channel", "sms")

        user = Signup.objects.filter(id=user_id).first() if user_id else Signup.objects.first()
        insurance = Insurance.objects.filter(id=insurance_id).first() if insurance_id else None

        if not title or not message:
            return Response({"error": "title و message الزامی است"}, status=400)

        notif = Notification.objects.create(
            user=user,
            insurance=insurance,
            title=title,
            message=message,
            notif_type=notif_type,
            channel=channel,
            sms_number=request.data.get("sms_number", "09121234567"),
            email_address=request.data.get("email_address", "user@example.com")
        )

        serializer = NotificationSerializer(notif)
        return Response({
            "success": True,
            "message": "اعلان با موفقیت ایجاد و ارسال گردید.",
            "notification": serializer.data
        }, status=201)


class UpdateInsuranceStatusAPIView(APIView):
    """
    به‌روزرسانی وضعیت پرونده بیمه و ارسال خودکار پیامک و ایمیل اطلاع‌رسانی
    """
    def post(self, request, insurance_id):
        try:
            insurance = Insurance.objects.get(id=insurance_id)
        except Insurance.DoesNotExist:
            return Response({"error": "درخواست بیمه یافت نشد"}, status=404)

        status = request.data.get("status")
        comment = request.data.get("comment", "")

        valid_statuses = ['pending_review', 'action_required', 'approved', 'paid', 'issued', 'rejected']
        if status not in valid_statuses:
            return Response({"error": f"وضعیت نامعتبر است. وضعیت‌های مجاز: {valid_statuses}"}, status=400)

        insurance.status = status
        insurance.save()

        # ارسال خودکار پیامک تغییر وضعیت
        from Insurance.models import Notification
        status_labels = dict(insurance.STATUS_CHOICES)
        title = f"تغییر وضعیت درخواست بیمه ({insurance.tracking_code})"
        msg = f"وضعیت پرونده شما به «{status_labels.get(status, status)}» تغییر یافت. {comment}"

        Notification.objects.create(
            user=insurance.signup,
            insurance=insurance,
            title=title,
            message=msg,
            notif_type="status_change",
            channel="all",
            sms_number="09121234567"
        )

        from .serializers import InsuranceSerializer
        return Response({
            "success": True,
            "new_status": status,
            "insurance": InsuranceSerializer(insurance).data
        })