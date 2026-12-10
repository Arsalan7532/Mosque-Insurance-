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
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)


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


@admin.register(Signup)
class SignupAdmin(admin.ModelAdmin):
    list_display = ('id', 'username', 'email', 'admin_access_badge', 'mosques_count', 'insurances_count')
    search_fields = ('username', 'email')
    ordering = ('-id',)
    inlines = [MainRegistrationInline]
    actions = ['export_selected_users_excel', 'export_all_users_excel', 'grant_admin_panel_access']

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
