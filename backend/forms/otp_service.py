import hashlib
import hmac
import json
import os
import re
from datetime import timedelta
from urllib.parse import urlparse

import requests
from django.conf import settings
from django.utils import timezone

from .models import OtpCode

OTP_TTL_SECONDS = 120
OTP_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
OTP_MAX_PER_HOUR = 5

_DIGIT_TRANS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')
_ALLOWED_OTP_HOSTS = {'console.melipayamak.com'}


def normalize_phone(value):
    digits = re.sub(r'\D', '', str(value or '').translate(_DIGIT_TRANS))
    if digits.startswith('98') and len(digits) == 12:
        digits = '0' + digits[2:]
    return digits


def is_valid_iran_mobile(phone):
    return bool(re.fullmatch(r'09\d{9}', phone or ''))


def mask_phone(phone):
    p = normalize_phone(phone)
    if len(p) == 11:
        return f'{p[:4]}***{p[7:]}'
    return p


def _otp_hmac_key():
    secret = os.environ.get('OTP_SECRET_KEY') or getattr(settings, 'SECRET_KEY', '') or 'mosque-otp-fallback'
    return secret.encode('utf-8')


def hash_otp_code(phone, purpose, code):
    msg = f'{phone}:{purpose}:{code}'.encode('utf-8')
    return hmac.new(_otp_hmac_key(), msg, hashlib.sha256).hexdigest()


def _get_validated_otp_url():
    raw_url = os.environ.get('MELIPAYAMAK_OTP_URL', '').strip()
    if not raw_url:
        return None, 'سرویس پیامک OTP روی سرور پیکربندی نشده است (متغیر محیطی MELIPAYAMAK_OTP_URL).'
    parsed = urlparse(raw_url)
    if parsed.scheme != 'https' or (parsed.hostname or '').lower() not in _ALLOWED_OTP_HOSTS:
        return None, 'آدرس سرویس پیامک OTP نامعتبر است.'
    return raw_url, None


def _send_via_melipayamak(phone):
    url, err = _get_validated_otp_url()
    if err:
        return None, err, 503

    payload = {'to': phone}
    try:
        resp = requests.post(url, json=payload, timeout=15)
    except requests.RequestException:
        return None, 'خطا در ارتباط با سرویس پیامک ملی‌پیامک. لطفاً کمی بعد دوباره تلاش کنید.', 502

    try:
        body = resp.json() if resp.content else {}
    except ValueError:
        body = {}

    if resp.status_code >= 400:
        status_text = str(body.get('status') or body.get('message') or '').strip()
        return None, status_text or 'ارسال پیامک کد تأیید ناموفق بود.', 502

    raw_code = str(body.get('code') or '').translate(_DIGIT_TRANS).strip()
    code_digits = re.sub(r'\D', '', raw_code)
    status_text = str(body.get('status') or '').strip()

    if not code_digits:
        return None, status_text or 'پاسخ معتبری از سرویس پیامک دریافت نشد.', 502

    return code_digits, None, 200


def issue_otp(phone, purpose, user=None, username='', payload=None):
    phone = normalize_phone(phone)
    if not is_valid_iran_mobile(phone):
        return None, 'شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.', 400

    now = timezone.now()
    latest = (
        OtpCode.objects.filter(phone=phone, purpose=purpose)
        .order_by('-created_at')
        .first()
    )
    if latest:
        elapsed = (now - latest.created_at).total_seconds()
        if elapsed < OTP_COOLDOWN_SECONDS:
            wait = int(OTP_COOLDOWN_SECONDS - elapsed) + 1
            return None, f'لطفاً {wait} ثانیه صبر کنید و دوباره درخواست کد دهید.', 429

    one_hour_ago = now - timedelta(hours=1)
    recent_count = OtpCode.objects.filter(phone=phone, created_at__gte=one_hour_ago).count()
    if recent_count >= OTP_MAX_PER_HOUR:
        return None, 'تعداد درخواست‌های کد تأیید بیش از حد مجاز است. لطفاً یک ساعت دیگر تلاش کنید.', 429

    code_digits, err, http_status = _send_via_melipayamak(phone)
    if err:
        return None, err, http_status

    # Invalidate previous active challenges for the same phone & purpose
    OtpCode.objects.filter(phone=phone, purpose=purpose, consumed=False).update(consumed=True)

    otp_obj = OtpCode.objects.create(
        user=user,
        username=username or (user.username if user else ''),
        phone=phone,
        purpose=purpose,
        code=code_digits,
        code_hash=hash_otp_code(phone, purpose, code_digits),
        payload_json=json.dumps(payload or {}, ensure_ascii=False) if payload else '',
        attempts=0,
        is_verified=False,
        consumed=False,
        expires_at=now + timedelta(seconds=OTP_TTL_SECONDS),
    )

    return otp_obj, None, 200


def verify_otp(phone, purpose, submitted_code):
    phone = normalize_phone(phone)
    code_digits = re.sub(r'\D', '', str(submitted_code or '').translate(_DIGIT_TRANS))
    if not is_valid_iran_mobile(phone) or not code_digits:
        return None, 'شماره موبایل یا کد تأیید نامعتبر است.', 400

    now = timezone.now()
    otp_obj = (
        OtpCode.objects.filter(phone=phone, purpose=purpose, consumed=False)
        .order_by('-created_at')
        .first()
    )
    if not otp_obj:
        return None, 'کد تأیید فعالی برای این شماره یافت نشد. لطفاً دوباره کد دریافت کنید.', 400

    if now > otp_obj.expires_at:
        otp_obj.consumed = True
        otp_obj.save(update_fields=['consumed'])
        return None, 'مدت اعتبار کد تأیید به پایان رسیده است. لطفاً کد جدید دریافت کنید.', 400

    if otp_obj.attempts >= OTP_MAX_ATTEMPTS:
        otp_obj.consumed = True
        otp_obj.save(update_fields=['consumed'])
        return None, 'تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.', 429

    expected_hash = otp_obj.code_hash
    actual_hash = hash_otp_code(phone, purpose, code_digits)
    if not hmac.compare_digest(expected_hash, actual_hash):
        otp_obj.attempts += 1
        if otp_obj.attempts >= OTP_MAX_ATTEMPTS:
            otp_obj.consumed = True
        otp_obj.save(update_fields=['attempts', 'consumed'])
        remaining = max(0, OTP_MAX_ATTEMPTS - otp_obj.attempts)
        if remaining == 0:
            return None, 'کد تأیید بیش از حد اشتباه وارد شد. لطفاً کد جدید دریافت کنید.', 429
        return None, f'کد تأیید وارد شده اشتباه است ({remaining} تلاش باقی‌مانده).', 400

    otp_obj.is_verified = True
    otp_obj.consumed = True
    otp_obj.verified_at = now
    otp_obj.save(update_fields=['is_verified', 'consumed', 'verified_at'])
    return otp_obj, None, 200
