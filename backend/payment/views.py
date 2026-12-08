import json
import random

from django.contrib import messages
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone

from Insurance.models import Coverage, Insurance
from Insurance.services.base_calculator import BaseCalculator
from Insurance.services.coverage_calculator import CoverageCalculator
from bimemasajed1.decorators import is_json_request
from forms.models import MainRegistration, Signup

from .models import Payment


def pay(request):
    username = getattr(request, 'session', {}).get('username')
    if not username:
        if is_json_request(request):
            return JsonResponse({'error': 'ابتدا وارد حساب کاربری خود شوید.'}, status=401)
        messages.error(request, 'ابتدا وارد شوید')
        return redirect('login')

    user = Signup.objects.filter(username=username).first()
    if not user:
        if is_json_request(request):
            return JsonResponse({'error': 'کاربر یافت نشد.'}, status=401)
        messages.error(request, 'کاربر یافت نشد')
        return redirect('login')

    if is_json_request(request) and request.method == 'POST':
        try:
            payload = json.loads((request.body.decode('utf-8') if request.body else '{}') or '{}')
        except (UnicodeDecodeError, json.JSONDecodeError):
            return JsonResponse({'error': 'ساختار داده پرداخت نامعتبر است.'}, status=400)

        insurance_id = payload.get('insuranceId')
        mosque_id = payload.get('mosqueId')
        ins = None
        if insurance_id:
            try:
                ins = (
                    Insurance.objects.filter(id=int(insurance_id), signup=user)
                    .only('id', 'signup_id', 'coverage_id', 'status', 'premium_quote', 'payment_date', 'transaction_id')
                    .first()
                )
            except (TypeError, ValueError):
                ins = None
        if not ins and mosque_id:
            ins = (
                Insurance.objects.filter(signup=user, coverage__mosque_id=mosque_id)
                .only('id', 'signup_id', 'coverage_id', 'status', 'premium_quote', 'payment_date', 'transaction_id')
                .order_by('-id')
                .first()
            )
        if not ins:
            return JsonResponse({'error': 'پرونده بیمه‌ای معتبری برای پرداخت یافت نشد.'}, status=404)

        try:
            amount = int(payload.get('amount') or ins.premium_quote or 0)
        except (TypeError, ValueError):
            amount = ins.premium_quote or 0

        ref_id = f'SHAP-{random.randint(1000000, 9999999)}'
        authority = f'A000000000000000000000000000{random.randint(100000, 999999)}'

        Payment.objects.create(
            insurance_data_id=ins.id,
            amount=max(0, amount),
            status='paid',
            authority=authority,
            ref_id=ref_id,
        )

        Insurance.objects.filter(id=ins.id, signup=user).update(
            status='payment_completed',
            payment_date=timezone.now(),
            transaction_id=ref_id,
        )

        return JsonResponse(
            {
                'success': True,
                'refId': ref_id,
                'authority': authority,
                'status': 'issuing',
                'message': 'پرداخت با موفقیت ثبت شد.',
            }
        )

    mosque_id = request.GET.get('mosque_id')
    mains = MainRegistration.objects.filter(registration=user)
    main = mains.filter(id=mosque_id).first() if mosque_id else mains.first()

    if not main:
        messages.error(request, 'ابتدا اطلاعات مسجد را وارد نمایید')
        return redirect('mainform')

    coverage = Coverage.objects.filter(signup=user, mosque=main).last()
    if not coverage:
        messages.error(request, 'ابتدا پوشش های خود را برای این مسجد انتخاب کنید')
        return redirect(f'/insurance/?mosque_id={main.id}')

    building = main.building.first()
    if not building:
        messages.error(
            request,
            'اطلاعات ساختمان (زیربنا) تکمیل نشده و امکان محاسبه وجود ندارد',
        )
        return redirect('buildform')

    base_price = BaseCalculator().calculate(building)
    calculator = CoverageCalculator(base_price, coverage)
    detail, coverage_total = calculator.calculate()
    final_total = base_price + coverage_total

    return render(
        request,
        'payment.html',
        {
            'detail_coverage': detail,
            'coverage_total': coverage_total,
            'final_total': final_total,
            'base_price': base_price,
            'coverage': coverage,
        },
    )