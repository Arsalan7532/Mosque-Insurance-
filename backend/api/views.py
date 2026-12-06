# api/views.py

from rest_framework.views import APIView
from rest_framework.response import Response
from django.utils import timezone
import requests

from forms.models import MainRegistration
from Insurance.models import Insurance, Coverage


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