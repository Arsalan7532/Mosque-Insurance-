from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import identify_hasher, make_password
from django.core.exceptions import PermissionDenied
from django.urls import path, reverse
from django.utils.html import format_html

from Insurance.excel_exports import build_all_users_excel_response
from .models import (
    BuildingInformation,
    MainRegistration,
    OtpCode,
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)
from jalali_utils import to_jalali_datetime


class MainRegistrationInline(admin.TabularInline):
    model = MainRegistration
    extra = 0
    fields = ('mosque_name', 'mosque_id', 'mosque_Capacity', 'created_phone', 'create_date')
    readonly_fields = ('create_date',)
    show_change_link = True


class PersonInfoInline(admin.TabularInline):
    model = PersonInfo
    extra = 0
    fields = ('servan_number', 'fullname_servan', 'person_role')


class BuildingInformationInline(admin.StackedInline):
    model = BuildingInformation
    extra = 0
    fields = (
        'total_land_area',
        'total_bulding_area',
        'user_type',
        'structure_type',
        'structure_age',
        'structure_meterage',
    )


class TrusteesBoardInline(admin.StackedInline):
    model = TrusteesBoard
    extra = 0
    fields = (
        'number_TrusteesBoard',
        'boss_fullname',
        'boss_nationalcode',
        'boss_phone',
        'boss_birthday',
        'secretary_fullname',
        'secretary_nationalcode',
        'secretary_phone',
        'secretary_birthday',
    )


class QuestionInline(admin.TabularInline):
    model = question
    extra = 0
    fields = ('bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek')


class OtpCodeInline(admin.TabularInline):
    model = OtpCode
    extra = 0
    can_delete = False
    fields = ('phone', 'purpose', 'code', 'is_verified', 'consumed', 'attempts', 'created_at', 'expires_at')
    readonly_fields = ('phone', 'purpose', 'code', 'is_verified', 'consumed', 'attempts', 'created_at', 'expires_at')

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Signup)
class SignupAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'username',
        'full_name',
        'phone',
        'is_phone_verified',
        'latest_otp_code',
        'email',
        'admin_access_badge',
        'mosques_count',
        'insurances_count',
    )
    search_fields = ('username', 'full_name', 'phone', 'email')
    list_filter = ('is_phone_verified',)
    ordering = ('-id',)
    inlines = [MainRegistrationInline, OtpCodeInline]
    actions = ['export_selected_users_excel', 'export_all_users_excel', 'grant_admin_panel_access']

    @admin.display(description='آخرین کد تأیید (OTP)')
    def latest_otp_code(self, obj):
        latest = obj.otp_codes.order_by('-created_at').first()
        if not latest:
            return '—'
        bg = '#d1fae5' if latest.is_verified else '#fef3c7'
        color = '#065f46' if latest.is_verified else '#92400e'
        return format_html(
            '<span style="font-family:monospace;font-weight:bold;background:{};color:{};padding:2px 8px;border-radius:6px;direction:ltr;display:inline-block;">{}</span>',
            bg,
            color,
            latest.code,
        )

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path(
                'export-all-excel/',
                self.admin_site.admin_view(self.export_all_users_excel_view),
                name='forms_signup_export_all_excel',
            ),
        ]
        return custom_urls + urls

    def get_actions(self, request):
        actions = super().get_actions(request)
        if not request.user.is_superuser:
            actions.pop('export_selected_users_excel', None)
            actions.pop('export_all_users_excel', None)
            actions.pop('grant_admin_panel_access', None)
        return actions

    def export_all_users_excel_view(self, request):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل کاربران است.')
        return build_all_users_excel_response(Signup.objects.all())

    @admin.display(description='دسترسی پنل ادمین')
    def admin_access_badge(self, obj):
        User = get_user_model()
        auth_user = User.objects.filter(username=obj.username).first()
        if not auth_user or not auth_user.is_staff:
            return 'کاربر عادی'
        url = reverse('admin:auth_user_change', args=[auth_user.pk])
        label = 'ادمین کل (سوپریوزر)' if auth_user.is_superuser else 'کارمند ادمین (تنظیم دسترسی)'
        color = '#065f46' if auth_user.is_superuser else '#1e40af'
        bg = '#d1fae5' if auth_user.is_superuser else '#dbeafe'
        return format_html(
            '<a href="{}" style="background:{};color:{};padding:3px 8px;border-radius:6px;font-weight:bold;font-size:11px;text-decoration:none;">{}</a>',
            url,
            bg,
            color,
            label,
        )

    @admin.display(description='تعداد مساجد')
    def mosques_count(self, obj):
        return obj.mosque.count()

    @admin.display(description='تعداد بیمه‌نامه‌ها')
    def insurances_count(self, obj):
        return obj.insurances.count()

    @admin.action(description='خروجی اکسل کامل کاربران انتخاب‌شده (مساجد، ساختمان، خادمین، هیأت امنا، پرسشنامه)')
    def export_selected_users_excel(self, request, queryset):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل مجاز به دریافت خروجی اکسل است.')
        return build_all_users_excel_response(queryset)

    @admin.action(description='خروجی اکسل کامل تمام کاربران سامانه (مساجد، ساختمان، خادمین، هیأت امنا، پرسشنامه)')
    def export_all_users_excel(self, request, queryset):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط ادمین کل مجاز به دریافت خروجی اکسل است.')
        return build_all_users_excel_response(Signup.objects.all())

    @admin.action(description='اعطای دسترسی پنل ادمین (کارمند) جهت تعیین سطوح دسترسی بخش‌ها')
    def grant_admin_panel_access(self, request, queryset):
        if not request.user.is_superuser:
            raise PermissionDenied('فقط سوپریوزر می‌تواند سطح دسترسی ادمین تعیین کند.')
        User = get_user_model()
        count = 0
        for signup in queryset:
            auth_user, _ = User.objects.get_or_create(
                username=signup.username,
                defaults={'email': signup.email, 'is_staff': True, 'is_active': True},
            )
            auth_user.email = signup.email
            auth_user.is_staff = True
            auth_user.is_active = True
            if signup.password:
                try:
                    identify_hasher(signup.password)
                    auth_user.password = signup.password
                except ValueError:
                    auth_user.set_password(signup.password)
            auth_user.save()
            count += 1
        self.message_user(
            request,
            f'دسترسی ورود به پنل ادمین برای {count} کاربر فعال شد. برای انتخاب بخش‌های مجاز، روی برچسب «کارمند ادمین» هر کاربر کلیک کنید.',
        )

    def save_model(self, request, obj, form, change):
        if obj.password:
            try:
                identify_hasher(obj.password)
            except ValueError:
                obj.password = make_password(obj.password)
        super().save_model(request, obj, form, change)


@admin.register(MainRegistration)
class MainRegistrationAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'mosque_name',
        'mosque_id',
        'registration',
        'mosque_Capacity',
        'created_phone',
        'mosque_phone',
        'create_date',
    )
    search_fields = (
        'mosque_name',
        'mosque_id',
        'created_phone',
        'mosque_postalcode',
        'registration__username',
    )
    list_filter = ('create_date',)
    list_select_related = ('registration',)
    readonly_fields = ('create_date',)
    ordering = ('-create_date',)
    inlines = [
        PersonInfoInline,
        BuildingInformationInline,
        TrusteesBoardInline,
        QuestionInline,
    ]


@admin.register(PersonInfo)
class PersonInfoAdmin(admin.ModelAdmin):
    list_display = ('id', 'fullname_servan', 'person_role', 'servan_number', 'registration')
    search_fields = ('fullname_servan', 'person_role', 'registration__mosque_name')
    list_filter = ('person_role',)
    list_select_related = ('registration',)


@admin.register(BuildingInformation)
class BuildingInformationAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'registration',
        'total_land_area',
        'total_bulding_area',
        'user_type',
        'structure_type',
        'structure_age',
        'structure_meterage',
    )
    search_fields = ('registration__mosque_name', 'structure_type', 'user_type')
    list_filter = ('structure_type', 'user_type')
    list_select_related = ('registration',)


@admin.register(TrusteesBoard)
class TrusteesBoardAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'registration',
        'number_TrusteesBoard',
        'boss_fullname',
        'boss_phone',
        'secretary_fullname',
        'secretary_phone',
    )
    search_fields = (
        'registration__mosque_name',
        'boss_fullname',
        'boss_nationalcode',
        'secretary_fullname',
        'secretary_nationalcode',
    )
    list_select_related = ('registration',)


@admin.register(question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('id', 'registration', 'bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek')
    list_filter = ('bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek')
    search_fields = ('registration__mosque_name',)
    list_select_related = ('registration',)


@admin.register(OtpCode)
class OtpCodeAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user_display',
        'phone',
        'purpose',
        'code_badge',
        'status_badge',
        'attempts',
        'created_at_jalali',
        'expires_at_jalali',
    )
    list_filter = ('purpose', 'is_verified', 'consumed', 'created_at')
    search_fields = ('username', 'user__username', 'user__full_name', 'phone', 'code')
    list_select_related = ('user',)
    ordering = ('-created_at',)
    readonly_fields = (
        'user',
        'username',
        'phone',
        'purpose',
        'code',
        'attempts',
        'is_verified',
        'consumed',
        'created_at',
        'expires_at',
        'verified_at',
    )
    exclude = ('code_hash', 'payload_json')

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser or super().has_view_permission(request, obj)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    @admin.display(description='کاربر')
    def user_display(self, obj):
        if obj.user:
            return obj.user.full_name or obj.user.username
        return obj.username or 'در انتظار ثبت‌نام'

    @admin.display(description='کد تأیید')
    def code_badge(self, obj):
        return format_html(
            '<span style="font-family:monospace;font-size:13px;font-weight:bold;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;padding:3px 10px;border-radius:6px;direction:ltr;display:inline-block;">{}</span>',
            obj.code,
        )

    @admin.display(description='وضعیت')
    def status_badge(self, obj):
        if obj.is_verified:
            return format_html('<span style="background:#d1fae5;color:#065f46;padding:2px 8px;border-radius:6px;font-weight:bold;font-size:11px;">تأیید شده</span>')
        if obj.consumed:
            return format_html('<span style="background:#e2e8f0;color:#475569;padding:2px 8px;border-radius:6px;font-weight:bold;font-size:11px;">منقضی / مصرف شده</span>')
        return format_html('<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:6px;font-weight:bold;font-size:11px;">در انتظار تأیید</span>')

    @admin.display(description='زمان ارسال')
    def created_at_jalali(self, obj):
        return to_jalali_datetime(obj.created_at) if obj.created_at else '—'

    @admin.display(description='زمان انقضا')
    def expires_at_jalali(self, obj):
        return to_jalali_datetime(obj.expires_at) if obj.expires_at else '—'
