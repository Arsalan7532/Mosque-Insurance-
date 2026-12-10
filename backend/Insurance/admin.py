from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.urls import path
from django.utils import timezone
from django.utils.html import format_html

import jalali_utils
from .excel_exports import build_insurance_excel_response
from .models import (
    Coverage,
    EndorsementRequest,
    Insurance,
    InsuranceDocument,
    LoginAnnouncement,
    LoginBanner,
    Notification,
)


@admin.register(LoginBanner)
class LoginBannerAdmin(admin.ModelAdmin):
    list_display = ('id', 'preview', 'title', 'link_display', 'order', 'is_active', 'created_at')
    list_editable = ('order', 'is_active')
    list_filter = ('is_active', 'created_at')
    search_fields = ('title', 'link')
    ordering = ('order', '-created_at')
    fields = ('title', 'image', 'link', 'order', 'is_active')
    actions = ['activate_banners', 'deactivate_banners']

    @admin.action(description='فعال‌سازی بنرهای انتخاب‌شده')
    def activate_banners(self, request, queryset):
        count = queryset.update(is_active=True)
        self.message_user(request, f'{count} بنر فعال شد.')

    @admin.action(description='غیرفعال‌سازی بنرهای انتخاب‌شده')
    def deactivate_banners(self, request, queryset):
        count = queryset.update(is_active=False)
        self.message_user(request, f'{count} بنر غیرفعال شد.')

    @admin.display(description='لینک اختصاصی')
    def link_display(self, obj):
        if obj.link:
            return format_html(
                '<a href="{}" target="_blank" rel="noopener noreferrer" dir="ltr" style="font-family:monospace;font-size:12px;">{}</a>',
                obj.link,
                obj.link,
            )
        return "بدون لینک"

    @admin.display(description='پیش‌نمایش بنر')
    def preview(self, obj):
        if obj.image:
            return format_html(
                '<img src="{}" alt="{}" style="width:160px;height:40px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" />',
                obj.image.url,
                obj.title,
            )
        return "بدون تصویر"


@admin.register(LoginAnnouncement)
class LoginAnnouncementAdmin(admin.ModelAdmin):
    list_display = ('id', 'text', 'order', 'is_active', 'created_at')
    list_editable = ('order', 'is_active')
    list_filter = ('is_active', 'created_at')
    search_fields = ('text',)
    ordering = ('order', '-created_at')
    fields = ('text', 'order', 'is_active')
    actions = ['activate_announcements', 'deactivate_announcements']

    @admin.action(description='فعال‌سازی اطلاعیه‌های انتخاب‌شده')
    def activate_announcements(self, request, queryset):
        count = queryset.update(is_active=True)
        self.message_user(request, f'{count} اطلاعیه فعال شد.')

    @admin.action(description='غیرفعال‌سازی اطلاعیه‌های انتخاب‌شده')
    def deactivate_announcements(self, request, queryset):
        count = queryset.update(is_active=False)
        self.message_user(request, f'{count} اطلاعیه غیرفعال شد.')


class InsuranceDocumentInline(admin.TabularInline):
    model = InsuranceDocument
    extra = 0
    fields = ('name', 'doc_type', 'file', 'file_size', 'status', 'rejection_reason')
    readonly_fields = ('file_size',)


class EndorsementRequestInline(admin.StackedInline):
    model = EndorsementRequest
    extra = 0
    fields = (
        'endorsement_number',
        'request_type',
        'details',
        'status',
        'premium_difference',
        'admin_notes',
        'created_at',
    )
    readonly_fields = ('created_at', 'endorsement_number')


@admin.register(EndorsementRequest)
class EndorsementRequestAdmin(admin.ModelAdmin):
    """
    پنل اختصاصی مدیران در جنگو برای بررسی و مدیریت درخواست‌های الحاقیه.
    """

    list_display = (
        'id',
        'endorsement_number_display',
        'get_mosque_name',
        'requested_by',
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
        'insurance__coverage__mosque__mosque_name',
        'requested_by__username',
        'details',
    )
    list_select_related = ('insurance', 'insurance__coverage', 'insurance__coverage__mosque', 'requested_by')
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
            'description': 'مشخصات کامل مسجد، متراژ زیربنا، اعضای هیات امنا و خادمین فعال',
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
            'description': 'تعیین مابه‌التفاوت حق بیمه و درج توضیحات جهت صدور و ارسال پیامک به نماینده مسجد',
        }),
    )

    actions = ['approve_endorsements', 'reject_endorsements']

    def endorsement_number_display(self, obj):
        return obj.endorsement_number or "در نوبت صدور"
    endorsement_number_display.short_description = "شماره الحاقیه"

    def get_mosque_name(self, obj):
        coverage = getattr(obj.insurance, 'coverage', None)
        mosque = getattr(coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "نام مسجد"

    def get_tracking_code(self, obj):
        return obj.insurance.tracking_code or f"#{obj.insurance_id}"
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
            obj.get_status_display(),
        )
    status_badge.short_description = "وضعیت بررسی"

    def premium_difference_display(self, obj):
        return f"{obj.premium_difference:,} تومان" if obj.premium_difference else "بدون هزینه"
    premium_difference_display.short_description = "مابه‌التفاوت"

    def created_at_jalali(self, obj):
        return jalali_utils.to_jalali_date(obj.created_at) or "—"
    created_at_jalali.short_description = "تاریخ ثبت"

    def mosque_full_info(self, obj):
        insurance = obj.insurance
        coverage = getattr(insurance, 'coverage', None)
        mosque = getattr(coverage, 'mosque', None)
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
            '<b>کد رهگیری پرونده:</b> {}<br/>'
            '<b>تاریخ اعتبار بیمه‌نامه:</b> تا {}'
            '</div>',
            mosque.mosque_name,
            mosque.mosque_id,
            mosque.mosque_address,
            area,
            boss_name,
            boss_phone,
            insurance.tracking_code or f"#{insurance.id}",
            insurance.valid_until_jalali or "نامشخص",
        )
    mosque_full_info.short_description = "اطلاعات مفید مسجد"

    @admin.action(description="تأیید درخواست‌های الحاقیه انتخاب‌شده و صدور رسمی")
    def approve_endorsements(self, request, queryset):
        for req in queryset:
            req.status = 'approved'
            req.save()
            coverage = getattr(req.insurance, 'coverage', None)
            mosque = getattr(coverage, 'mosque', None)
            mosque_name = mosque.mosque_name if mosque else "مسجد ثبت‌شده"
            sms_number = mosque.created_phone if mosque else None
            Notification.objects.create(
                user=req.requested_by,
                insurance=req.insurance,
                title="تأیید درخواست الحاقیه و صدور رسمی",
                message=(
                    f"درخواست الحاقیه شما برای مسجد {mosque_name} تأیید "
                    f"و الحاقیه به شماره {req.endorsement_number} صادر گردید."
                ),
                notif_type='status_change',
                channel='all',
                sms_number=sms_number,
            )
        self.message_user(
            request,
            f"{queryset.count()} درخواست الحاقیه با موفقیت تایید و اعلان اطلاع‌رسانی ثبت شد.",
        )

    @admin.action(description="رد درخواست‌های الحاقیه انتخاب‌شده")
    def reject_endorsements(self, request, queryset):
        for req in queryset:
            req.status = 'rejected'
            req.reviewed_at = timezone.now()
            req.save()
            coverage = getattr(req.insurance, 'coverage', None)
            mosque = getattr(coverage, 'mosque', None)
            sms_number = mosque.created_phone if mosque else None
            Notification.objects.create(
                user=req.requested_by,
                insurance=req.insurance,
                title="عدم تأیید درخواست الحاقیه",
                message="درخواست الحاقیه شما مورد موافقت قرار نگرفت. لطفاً با پشتیبانی تماس حاصل فرمایید.",
                notif_type='status_change',
                channel='sms',
                sms_number=sms_number,
            )
        self.message_user(request, f"{queryset.count()} درخواست الحاقیه رد گردید.")


@admin.register(Insurance)
class InsuranceAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'tracking_code',
        'signup',
        'get_mosque_name',
        'status_badge',
        'policy_file_status',
        'premium_quote_display',
        'issued_at_jalali',
        'start_date_jalali',
        'valid_until_jalali',
        'remaining_days_display',
        'created_at_jalali',
    )
    list_filter = ('status', 'endorsement_requested', 'created_at')
    search_fields = (
        'tracking_code',
        'transaction_id',
        'coverage__mosque__mosque_name',
        'signup__username',
        'signup__email',
    )
    list_select_related = ('signup', 'coverage', 'coverage__mosque')
    readonly_fields = ('created_at', 'updated_at', 'issued_at_jalali', 'start_date_jalali', 'valid_until_jalali')
    inlines = [EndorsementRequestInline, InsuranceDocumentInline]
    actions = ['mark_approved', 'mark_issued', 'mark_rejected', 'export_selected_to_excel', 'export_all_filtered_to_excel']

    fieldsets = (
        ('تأیید و بارگذاری فایل بیمه‌نامه رسمی', {
            'fields': (
                'status',
                'policy_image',
            ),
            'description': 'پس از پرداخت، وضعیت را به «بیمه‌نامه فعال» تغییر داده و فایل PDF یا تصویر بیمه‌نامه رسمی را بارگذاری کنید تا در پورتال کاربر نمایش داده شود.',
        }),
        ('مشخصات اصلی بیمه‌نامه', {
            'fields': (
                'signup',
                'coverage',
                'tracking_code',
                'premium_quote',
            )
        }),
        ('اطلاعات پرداخت و اعتبار', {
            'fields': (
                'transaction_id',
                'quote_received_at',
                'payment_date',
                'issued_at',
                'valid_until',
                'issued_at_jalali',
                'start_date_jalali',
                'valid_until_jalali',
            )
        }),
        ('الحاقیه و زمان‌بندی', {
            'fields': (
                'endorsement_requested',
                'endorsement_notes',
                'created_at',
                'updated_at',
            )
        }),
    )

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path(
                'export-excel/',
                self.admin_site.admin_view(self.export_filtered_excel_view),
                name='insurance_insurance_export_excel',
            ),
        ]
        return custom_urls + urls

    def get_actions(self, request):
        actions = super().get_actions(request)
        if not request.user.is_superuser:
            actions.pop('export_selected_to_excel', None)
            actions.pop('export_all_filtered_to_excel', None)
        return actions

    def export_filtered_excel_view(self, request):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.')
        cl = self.get_changelist_instance(request)
        qs = cl.get_queryset(request)
        return build_insurance_excel_response(qs)

    def save_model(self, request, obj, form, change):
        prev_status = None
        if change and obj.pk:
            prev_status = Insurance.objects.filter(pk=obj.pk).values_list('status', flat=True).first()
        super().save_model(request, obj, form, change)
        if obj.status == 'issued' and prev_status != 'issued':
            mosque = getattr(getattr(obj, 'coverage', None), 'mosque', None)
            mosque_name = mosque.mosque_name if mosque else 'مسجد ثبت‌شده'
            Notification.objects.create(
                user=obj.signup,
                insurance=obj,
                title='صدور و بارگذاری بیمه‌نامه رسمی مسجد',
                message=(
                    f'بیمه‌نامه رسمی {mosque_name} با کد رهگیری {obj.tracking_code} تأیید و صادر شد '
                    'و از بخش «بیمه‌های من» قابل مشاهده و دانلود است.'
                ),
                notif_type='status_change',
                channel='all',
                sms_number=mosque.created_phone if mosque else None,
            )

    def get_mosque_name(self, obj):
        coverage = getattr(obj, 'coverage', None)
        mosque = getattr(coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "نام مسجد"

    def policy_file_status(self, obj):
        if obj.policy_image:
            return format_html(
                '<a href="{}" target="_blank" rel="noopener noreferrer" style="background:#dcfce7;color:#166534;padding:3px 8px;border-radius:6px;font-weight:bold;font-size:11px;text-decoration:none;">فایل بارگذاری شده</a>',
                obj.policy_image.url,
            )
        return format_html(
            '<span style="background:#fef3c7;color:#92400e;padding:3px 8px;border-radius:6px;font-size:11px;">در انتظار آپلود</span>'
        )
    policy_file_status.short_description = "فایل بیمه‌نامه"

    def status_badge(self, obj):
        colors = {
            'pending_review': 'background-color: #fef3c7; color: #92400e;',
            'action_required': 'background-color: #ffedd5; color: #9a3412;',
            'approved': 'background-color: #dbeafe; color: #1e40af;',
            'paid': 'background-color: #dcfce7; color: #166534;',
            'issuing': 'background-color: #dbeafe; color: #1e3a8a;',
            'payment_completed': 'background-color: #dcfce7; color: #166534;',
            'issued': 'background-color: #d1fae5; color: #065f46;',
            'rejected': 'background-color: #fee2e2; color: #991b1b;',
            'failed': 'background-color: #fee2e2; color: #991b1b;',
        }
        style = colors.get(obj.status, 'background-color: #f1f5f9; color: #334155;')
        return format_html(
            '<span style="padding: 3px 8px; border-radius: 6px; font-weight: bold; font-size: 11px; {}">{}</span>',
            style,
            obj.get_status_display(),
        )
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

    def created_at_jalali(self, obj):
        return jalali_utils.to_jalali_date(obj.created_at) or "—"
    created_at_jalali.short_description = "تاریخ ثبت"

    @admin.action(description="تأیید پرونده‌های انتخاب‌شده (آماده پرداخت)")
    def mark_approved(self, request, queryset):
        updated = queryset.update(status='approved', quote_received_at=timezone.now())
        self.message_user(request, f"{updated} پرونده بیمه‌ای تأیید شد.")

    @admin.action(description="صدور نهایی بیمه‌نامه‌های انتخاب‌شده")
    def mark_issued(self, request, queryset):
        now = timezone.now()
        count = 0
        for ins in queryset:
            ins.status = 'issued'
            ins.issued_at = now
            ins.valid_until = now + timezone.timedelta(days=365)
            ins.save()
            count += 1
        self.message_user(request, f"{count} بیمه‌نامه با موفقیت صادر و فعال شد.")

    @admin.action(description="رد پرونده‌های انتخاب‌شده")
    def mark_rejected(self, request, queryset):
        updated = queryset.update(status='rejected')
        self.message_user(request, f"{updated} پرونده رد شد.")

    @admin.action(description="خروجی اکسل کامل بیمه‌نامه‌های انتخاب‌شده (هر کد رهگیری یک شیت)")
    def export_selected_to_excel(self, request, queryset):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.')
        return build_insurance_excel_response(queryset)

    @admin.action(description="خروجی اکسل کل نتایج فیلترشده فعلی (هر کد رهگیری یک شیت)")
    def export_all_filtered_to_excel(self, request, queryset):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.')
        cl = self.get_changelist_instance(request)
        return build_insurance_excel_response(cl.get_queryset(request))


@admin.register(InsuranceDocument)
class InsuranceDocumentAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'get_mosque_name', 'insurance', 'doc_type', 'file_size', 'status', 'uploaded_at')
    list_filter = ('status', 'doc_type', 'uploaded_at')
    search_fields = ('name', 'insurance__tracking_code', 'insurance__coverage__mosque__mosque_name')
    list_select_related = ('insurance', 'insurance__coverage', 'insurance__coverage__mosque')
    actions = ['verify_documents', 'reject_documents']

    def get_mosque_name(self, obj):
        coverage = getattr(obj.insurance, 'coverage', None)
        mosque = getattr(coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"
    get_mosque_name.short_description = "مسجد"

    @admin.action(description="تأیید مدارک انتخاب‌شده")
    def verify_documents(self, request, queryset):
        updated = queryset.update(status='verified', rejection_reason='')
        self.message_user(request, f"{updated} مدرک تأیید شد.")

    @admin.action(description="رد مدارک انتخاب‌شده")
    def reject_documents(self, request, queryset):
        updated = queryset.update(status='rejected')
        self.message_user(request, f"{updated} مدرک رد شد.")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'user', 'insurance', 'notif_type', 'channel', 'sms_number', 'is_read', 'created_at')
    list_filter = ('channel', 'notif_type', 'is_read', 'created_at')
    search_fields = ('title', 'message', 'user__username', 'sms_number', 'email_address')
    list_select_related = ('user', 'insurance')


@admin.register(Coverage)
class CoverageAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'signup',
        'mosque',
        'vahanele_motori',
        'hazine_pezezhki',
        'jange_az_sanavi',
        'tabareh_66',
        'masouliat_ashkhas_sevom',
        'mamooriat_kharej',
        'die_increase',
    )
    list_filter = (
        'vahanele_motori',
        'hazine_pezezhki',
        'jange_az_sanavi',
        'tabareh_66',
        'masouliat_ashkhas_sevom',
        'mamooriat_kharej',
        'die_increase',
    )
    search_fields = ('signup__username', 'mosque__mosque_name')
    list_select_related = ('signup', 'mosque')
    fieldsets = (
        ('مالکیت و مسجد', {
            'fields': ('signup', 'mosque')
        }),
        ('پوشش‌های اصلی و اضافی', {
            'fields': (
                'vahanele_motori',
                'hazine_pezezhki',
                'jange_az_sanavi',
                'masouliat_ashkhas_sevom',
                'tedad_diyat',
                'masouliat_mojri',
            )
        }),
        ('پوشش‌های پارامتریک', {
            'fields': (
                ('tabareh_66', 'tabareh_66_person', 'tabareh_66_total'),
                ('mamooriat_kharej', 'mamooriat_kharej_person', 'mamooriat_kharej_total'),
                ('gharamat_roozane', 'gharamat_roozane_person', 'gharamat_roozane_total'),
                ('hazine_kargoshay', 'hazine_kargoshay_person', 'hazine_kargoshay_total'),
            )
        }),
        ('افزایش ریالی دیه', {
            'fields': ('die_increase', 'die_increase_option')
        }),
    )
