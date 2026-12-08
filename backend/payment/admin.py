from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'get_user',
        'get_mosque',
        'insurance_data',
        'amount_display',
        'status',
        'ref_id',
        'authority',
        'created_at',
    )
    list_filter = ('status', 'created_at')
    search_fields = (
        'ref_id',
        'authority',
        'insurance_data__tracking_code',
        'insurance_data__signup__username',
        'insurance_data__coverage__mosque__mosque_name',
    )
    list_select_related = (
        'insurance_data',
        'insurance_data__signup',
        'insurance_data__coverage',
        'insurance_data__coverage__mosque',
    )
    readonly_fields = ('created_at',)

    @admin.display(description='کاربر')
    def get_user(self, obj):
        return obj.insurance_data.signup if obj.insurance_data else "نامشخص"

    @admin.display(description='مسجد')
    def get_mosque(self, obj):
        coverage = getattr(obj.insurance_data, 'coverage', None)
        mosque = getattr(coverage, 'mosque', None)
        return mosque.mosque_name if mosque else "نامشخص"

    @admin.display(description='مبلغ پرداختی')
    def amount_display(self, obj):
        return f"{obj.amount:,} تومان" if obj.amount else "۰"
