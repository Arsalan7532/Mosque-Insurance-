from django.contrib import admin
from .models import (
    BuildingInformation,
    MainRegistration,
    PersonInfo,
    Signup,
    TrusteesBoard,
    question,
)


@admin.register(Signup)
class SignupAdmin(admin.ModelAdmin):
    list_display = ('id', 'username', 'email')
    search_fields = ('username', 'email')


@admin.register(MainRegistration)
class MainRegistrationAdmin(admin.ModelAdmin):
    list_display = ('id', 'mosque_name', 'mosque_id', 'registration', 'mosque_Capacity', 'created_phone', 'create_date')
    search_fields = ('mosque_name', 'mosque_id', 'created_phone', 'registration__username')
    list_filter = ('create_date',)


@admin.register(PersonInfo)
class PersonInfoAdmin(admin.ModelAdmin):
    list_display = ('id', 'fullname_servan', 'person_role', 'servan_number', 'registration')
    search_fields = ('fullname_servan', 'person_role', 'registration__mosque_name')


@admin.register(BuildingInformation)
class BuildingInformationAdmin(admin.ModelAdmin):
    list_display = ('id', 'registration', 'total_land_area', 'total_bulding_area', 'structure_type', 'structure_age')
    search_fields = ('registration__mosque_name', 'structure_type')


@admin.register(TrusteesBoard)
class TrusteesBoardAdmin(admin.ModelAdmin):
    list_display = ('id', 'registration', 'number_TrusteesBoard', 'boss_fullname', 'boss_phone', 'secretary_fullname')
    search_fields = ('registration__mosque_name', 'boss_fullname', 'secretary_fullname')


@admin.register(question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('id', 'registration', 'bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek')
    list_filter = ('bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek')
