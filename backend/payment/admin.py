from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ('id', 'insurance_data', 'amount', 'status', 'ref_id', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('ref_id', 'authority')
