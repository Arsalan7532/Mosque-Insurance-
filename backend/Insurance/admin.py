from django.contrib import admin
from django.utils.html import format_html
from django.utils import timezone
from .models import Insurance, Coverage, InsuranceDocument, Notification, EndorsementRequest

class InsuranceDocumentInline(admin.TabularInline):
    model = InsuranceDocument
    extra = 0
    fields = ('name', 'doc_type', 'file', 'file_size', 'status', 'rejection_reason')
    readonly_fields = ('file_size',)

class EndorsementRequestInline(admin.StackedInline):
    model = EndorsementRequest
    extra = 0
    fields = ('endorsement_number', 'request_type', 'details', 'status', 'premium_difference', 'admin_notes', 'created_at')
    readonly_fields = ('created_at', 'endorsement_number')

@admin.register(EndorsementRequest)
class EndorsementRequestAdmin(admin.ModelAdmin):
    """
    پنل اختصاصی پشتیبانان در جنگو برای بررسی و مدیریت درخواست‌های الحاقیه:
    پشتیبانان در این پنل تمامی اطلاعات مفید، مشخصات مسجد، زیربنا، خادمین،
    شرح تغییرات و مدارک ضمیمه را مشاهده کرده و تصمیم‌گیری می‌نمایند.
    """
    list_display = (
        'id',
        'endorsement_number_display',
        'get_mosque_name',
        'get_tracking_code',
        'request_type_display',
        'status_badge',
        'premium_difference_display',
        'created_at_jalali',
    )
    list_filter = ('status', 'request_type', 'created_at')
    search_fields = (
        'endorsement_number',
        'insurance__tracking_code',
        'insurance__policy_number',
        'insurance__coverage__mosque__mosque_name',
        'requested_by__username',
        'details',
    )
    readonly_fields = ('created_at', 'reviewed_at', 'endorsement_number', 'mosque_full_info')
    
    fieldsets = (
        ('اطلاعات کلی درخواست الحاقیه', {
            'fields': (
                'endorsement_number',
                'insurance',
                'requested_by',
                'request_type',
                'status',
                'created_at',
                'reviewed_at',
            )
        }),
        ('اطلاعات مسجد و وضعیت پوشش فعلی', {
            'fields': ('mosque_full_info',),
            'description': 'مشخصات کامل مسجد، متراژ زیربنا، اعضای هیات امنا و خادمین فعال'
        }),
        ('شرح تغییرات درخواست شده توسط متقاضی', {
            'fields': (
                'details',
                'attached_document',
            )
        }),
        ('تصمیم‌گیری پشتیبان و صدور الحاقیه رسمی', {
            'fields': (
                'premium_difference',
                'admin_notes',
            ),
            'description': 'تعیین مابه‌التفاوت حق بیمه و درج توضیحات جهت صدور و ارسال پیامک به نماینده مسجد'
        }),
    )

    actions = ['approve_endorsements', 'reject_endorsements']

    def endorsement_number_display(self, obj):
        return obj.endorsement_number or "در نوبت صدور"
    endorsement_number_display.short_description = "شماره الحاقیه"

    def get_mosque_name(self, obj):
        mosque = getattr(obj.insurance.coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "نام مسجد"

    def get_tracking_code(self, obj):
        return obj.insurance.tracking_code
    get_tracking_code.short_description = "کد رهگیری بیمه‌نامه"

    def request_type_display(self, obj):
        return obj.get_request_type_display()
    request_type_display.short_description = "نوع الحاقیه"

    def status_badge(self, obj):
        colors = {
            'pending': 'background-color: #fef3c7; color: #92400e; border: 1px solid #fde68a;',
            'approved': 'background-color: #d1fae5; color: #065f46; border: 1px solid #a7f3d0;',
            'rejected': 'background-color: #fee2e2; color: #991b1b; border: 1px solid #fecaca;',
        }
        style = colors.get(obj.status, '')
        return format_html(
            '<span style="padding: 4px 10px; border-radius: 6px; font-weight: bold; font-size: 11px; {}">{}</span>',
            style,
            obj.get_status_display()
        )
    status_badge.short_description = "وضعیت بررسی"

    def premium_difference_display(self, obj):
        return f"{obj.premium_difference:,} تومان" if obj.premium_difference else "بدون هزینه"
    premium_difference_display.short_description = "مابه‌التفاوت"

    def created_at_jalali(self, obj):
        import jalali_utils
        return jalali_utils.to_jalali_date(obj.created_at)
    created_at_jalali.short_description = "تاریخ ثبت"

    def mosque_full_info(self, obj):
        insurance = obj.insurance
        mosque = getattr(insurance.coverage, 'mosque', None)
        if not mosque:
            return "اطلاعات مسجد ثبت نشده است."
        
        building = mosque.building.first()
        area = building.total_bulding_area if building else "نامشخص"
        boss = mosque.TrusteesBoard.first()
        boss_name = boss.boss_fullname if boss else "نامشخص"
        boss_phone = boss.boss_phone if boss else mosque.created_phone

        return format_html(
            '<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 12px; line-height: 1.8;">'
            '<b>نام مسجد:</b> {} (کد: {})<br/>'
            '<b>نشانی:</b> {}<br/>'
            '<b>متراژ زیربنای فعلی:</b> {} مترمربع<br/>'
            '<b>رئیس هیأت امنا:</b> {} ({})<br/>'
            '<b>شماره بیمه‌نامه معتبر:</b> {}<br/>'
            '<b>تاریخ اعتبار بیمه‌نامه:</b> تا {}'
            '</div>',
            mosque.mosque_name,
            mosque.mosque_id,
            mosque.mosque_address,
            area,
            boss_name,
            boss_phone,
            insurance.policy_number or insurance.tracking_code,
            insurance.valid_until_jalali,
        )
    mosque_full_info.short_description = "اطلاعات مفید مسجد"

    @admin.action(description="✅ تأیید درخواست‌های الحاقیه انتخاب‌شده و صدور رسمی")
    def approve_endorsements(self, request, queryset):
        for req in queryset:
            req.status = 'approved'
            req.save()
            # ارسال خودکار اعلان و پیامک به نماینده مسجد
            Notification.objects.create(
                user=req.requested_by,
                insurance=req.insurance,
                title="تأیید درخواست الحاقیه و صدور رسمی",
                message=f"درخواست الحاقیه شما برای مسجد {req.insurance.coverage.mosque.mosque_name} تأیید و الحاقیه به شماره {req.endorsement_number} صادر گردید.",
                notif_type='status_change',
                channel='all',
                sms_number=req.insurance.coverage.mosque.created_phone
            )
        self.message_user(request, f"{queryset.count()} درخواست الحاقیه با موفقیت تایید و پیامک اطلاع‌رسانی ارسال شد.")

    @admin.action(description="❌ رد درخواست‌های الحاقیه انتخاب‌شده")
    def reject_endorsements(self, request, queryset):
        for req in queryset:
            req.status = 'rejected'
            req.reviewed_at = timezone.now()
            req.save()
            Notification.objects.create(
                user=req.requested_by,
                insurance=req.insurance,
                title="عدم تأیید درخواست الحاقیه",
                message=f"درخواست الحاقیه شما متأسفانه مورد موافقت قرار نگرفت. لطفاً با پشتیبانی تماس حاصل فرمایید.",
                notif_type='status_change',
                channel='sms',
                sms_number=req.insurance.coverage.mosque.created_phone
            )
        self.message_user(request, f"{queryset.count()} درخواست الحاقیه رد گردید.")


@admin.register(Insurance)
class InsuranceAdmin(admin.ModelAdmin):
    list_display = (
        'tracking_code',
        'get_mosque_name',
        'policy_number',
        'status_badge',
        'premium_quote_display',
        'issued_at_jalali',
        'valid_until_jalali',
        'remaining_days_display',
    )
    list_filter = ('status', 'created_at')
    search_fields = ('tracking_code', 'policy_number', 'coverage__mosque__mosque_name', 'signup__username')
    inlines = [EndorsementRequestInline, InsuranceDocumentInline]

    def get_mosque_name(self, obj):
        mosque = getattr(obj.coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "نام مسجد"

    def status_badge(self, obj):
        return format_html('<b>{}</b>', obj.get_status_display())
    status_badge.short_description = "وضعیت"

    def premium_quote_display(self, obj):
        return f"{obj.premium_quote:,} تومان" if obj.premium_quote else "۰"
    premium_quote_display.short_description = "حق بیمه"

    def remaining_days_display(self, obj):
        days = obj.remaining_days
        if days is None:
            return "غیرفعال"
        return f"{days} روز مانده"
    remaining_days_display.short_description = "اعتبار باقی‌مانده"


@admin.register(InsuranceDocument)
class InsuranceDocumentAdmin(admin.ModelAdmin):
    list_display = ('name', 'get_mosque_name', 'doc_type', 'file_size', 'status', 'uploaded_at')
    list_filter = ('status', 'doc_type')
    search_fields = ('name', 'insurance__tracking_code')

    def get_mosque_name(self, obj):
        mosque = getattr(obj.insurance.coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "مسجد"


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'notif_type', 'channel', 'sms_number', 'is_read', 'created_at')
    list_filter = ('channel', 'notif_type', 'is_read')
    search_fields = ('title', 'message', 'user__username', 'sms_number')


@admin.register(Coverage)
class CoverageAdmin(admin.ModelAdmin):
    list_display = ('id', 'signup', 'mosque', 'vahanele_motori', 'hazine_pezezhki', 'tabareh_66', 'die_increase')
    search_fields = ('signup__username', 'mosque__mosque_name')
