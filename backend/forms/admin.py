from django.contrib import admin
from django.contrib.auth.hashers import identify_hasher, make_password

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
    list_display = ('id', 'username', 'email', 'mosques_count', 'insurances_count')
    search_fields = ('username', 'email')
    ordering = ('-id',)
    inlines = [MainRegistrationInline]

    @admin.display(description='تعداد مساجد')
    def mosques_count(self, obj):
        return obj.mosque.count()

    @admin.display(description='تعداد بیمه‌نامه‌ها')
    def insurances_count(self, obj):
        return obj.insurances.count()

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
