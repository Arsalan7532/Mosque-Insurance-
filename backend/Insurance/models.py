import secrets
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from forms.models import Signup, MainRegistration
import jalali_utils


def generate_unique_tracking_code():
    """Generate a unique 7-digit numeric tracking code (9,000,000 combinations, > 20,000 required)."""
    for _ in range(30):
        code = str(secrets.randbelow(9_000_000) + 1_000_000)
        if not Insurance.objects.filter(tracking_code=code).exists():
            return code
    return str(secrets.randbelow(90_000_000) + 10_000_000)


class LoginBanner(models.Model):
    """بنرهای اسلایدر صفحه ورود (نسبت ابعاد ۴ به ۱ مانند ۸۰۰×۲۰۰ برای دسکتاپ و موبایل)"""

    title = models.CharField(max_length=150, verbose_name="عنوان بنر")
    image = models.ImageField(
        upload_to='login_banners/',
        verbose_name="تصویر بنر (نسبت ۴ به ۱، مثلاً ۸۰۰×۲۰۰)",
    )
    link = models.CharField(
        max_length=500,
        blank=True,
        default='',
        verbose_name="لینک اختصاصی بنر (اختیاری)",
        help_text="لینک منحصر‌به‌فرد برای این بنر (شروع با https://، http:// یا مسیر داخلی /)",
    )
    order = models.PositiveIntegerField(default=0, verbose_name="ترتیب نمایش")
    is_active = models.BooleanField(default=True, verbose_name="فعال")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="تاریخ ایجاد")

    class Meta:
        verbose_name = "بنر اسلایدر صفحه ورود"
        verbose_name_plural = "بنرهای اسلایدر صفحه ورود"
        ordering = ['order', '-created_at']

    def clean(self):
        super().clean()
        cleaned_link = (self.link or '').strip()
        self.link = cleaned_link
        if cleaned_link:
            if not (
                cleaned_link.startswith('https://')
                or cleaned_link.startswith('http://')
                or cleaned_link.startswith('/')
            ):
                raise ValidationError({'link': 'لینک بنر باید با https://، http:// یا / شروع شود.'})
            qs = LoginBanner.objects.filter(link=cleaned_link)
            if self.pk:
                qs = qs.exclude(pk=self.pk)
            if qs.exists():
                raise ValidationError({'link': 'این لینک قبلاً برای بنر دیگری ثبت شده است. لطفاً لینک منحصر‌به‌فرد وارد کنید.'})

    def __str__(self):
        return self.title


class LoginAnnouncement(models.Model):
    """اطلاعیه‌های تک‌خطی متحرک بالای فرم ورود و ثبت‌نام"""

    text = models.CharField(
        max_length=280,
        verbose_name="متن اطلاعیه (تک‌خطی)",
        help_text="متن کوتاه و تک‌خطی جهت نمایش در نوار اطلاعیه بالای صفحه ورود (پیشنهاد: ۲ تا ۳ اطلاعیه فعال)",
    )
    order = models.PositiveIntegerField(default=0, verbose_name="ترتیب نمایش")
    is_active = models.BooleanField(default=True, verbose_name="فعال")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="تاریخ ایجاد")

    class Meta:
        verbose_name = "اطلاعیه صفحه ورود"
        verbose_name_plural = "اطلاعیه‌های صفحه ورود"
        ordering = ['order', '-created_at']

    def clean(self):
        super().clean()
        cleaned_text = ' '.join((self.text or '').splitlines()).strip()
        if not cleaned_text:
            raise ValidationError({'text': 'متن اطلاعیه نمی‌تواند خالی باشد.'})
        self.text = cleaned_text

    def save(self, *args, **kwargs):
        self.text = ' '.join((self.text or '').splitlines()).strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.text[:60]


class Coverage(models.Model):
    # allow multiple coverage records per signup (previously OneToOne)
    signup = models.ForeignKey(
        Signup,
        on_delete=models.CASCADE,
        related_name="coverages"
    )
    mosque = models.ForeignKey(
        MainRegistration,
        on_delete=models.CASCADE,
        related_name="coverages",
        null=True,
        blank=True,
        verbose_name="مسجد"
    )
    vahanele_motori = models.BooleanField(default=False)  # حوادث ناشی از وسایل نقلیه موتوری
    hazine_pezezhki = models.BooleanField(default=False)  # جبران هزینه های پزشکی
    jange_az_sanavi = models.BooleanField(default=False)  # خسارت ناشی از جنگ
    tabareh_66 = models.BooleanField(default=False)       # تبصره 1 ماده 66 قانون تامین اجتماعی
    masouliat_ashkhas_sevom = models.BooleanField(default=False)  # مسئولیت در قبال اشخاص ثالث
    tedad_diyat = models.BooleanField(default=False)      # تعدد دیات و دیات غیر مسری
    mamooriat_kharej = models.BooleanField(default=False) # مأموریت خارج از کارگاه
    masouliat_mojri = models.BooleanField(default=False)  # مسئولیت مجری ذیصلاح ساختمان
    gharamat_roozane = models.BooleanField(default=False) # غرامت دستمزد روزانه
    hazine_kargoshay = models.BooleanField(default=False) # هزینه‌های پرداختی به کارشناس

    # ---- پوشش‌هایی که پارامتر دارند ----

    # تبصره 66
    tabareh_66_person = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    tabareh_66_total = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    # ماموریت خارج
    mamooriat_kharej_person = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    mamooriat_kharej_total = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    # غرامت دستمزد روزانه
    gharamat_roozane_person = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    gharamat_roozane_total = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    # هزینه کارشناس
    hazine_kargoshay_person = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    hazine_kargoshay_total = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    # ---- افزایش ریالی دیه (سه حالت) ----
    DIE_CHOICES = [
        ("1", "حداکثر یکسال"),
        ("2", "حداکثر دو سال"),
        ("3", "حداکثر سه سال"),
    ]
    die_increase = models.BooleanField(default=False)
    die_increase_option = models.CharField(max_length=1, choices=DIE_CHOICES, null=True, blank=True)

    def __str__(self):
        return f"Coverages for {self.signup}"


class Insurance(models.Model):
    signup = models.ForeignKey(Signup, on_delete=models.CASCADE, related_name="insurances", verbose_name="کاربر")
    coverage = models.ForeignKey(Coverage, on_delete=models.CASCADE, related_name="insurances", verbose_name="پوشش")
    tracking_code = models.CharField(max_length=50, unique=True, null=True, blank=True, verbose_name="کد رهگیری")
    premium_quote = models.PositiveIntegerField(null=True, blank=True, verbose_name="مبلغ حق بیمه")

    STATUS_CHOICES = [
        ('pending_review', 'در انتظار بررسی'),
        ('action_required', 'نیاز به اصلاح مدارک'),
        ('approved', 'تأیید شده'),
        ('paid', 'پرداخت شده'),
        ('issuing', 'در صف صدور'),
        ('issued', 'بیمه‌نامه فعال'),
        ('rejected', 'رد شده'),
        ('payment_completed', 'پرداخت شد (در صف صدور)'),
        ('failed', 'ناموفق'),
    ]
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending_review', verbose_name="وضعیت پرونده")

    policy_image = models.FileField(
        upload_to='insurance_policies/',
        null=True,
        blank=True,
        verbose_name='فایل/تصویر بیمه‌نامه رسمی (PDF یا تصویر)'
    )
    transaction_id = models.CharField(max_length=100, null=True, blank=True, verbose_name="شناسه تراکنش بانکی")

    quote_received_at = models.DateTimeField(null=True, blank=True)
    payment_date = models.DateTimeField(null=True, blank=True)
    issued_at = models.DateTimeField(null=True, blank=True, verbose_name="تاریخ تأیید و صدور")
    valid_until = models.DateTimeField(null=True, blank=True, verbose_name="تاریخ انقضا")

    endorsement_requested = models.BooleanField(default=False, verbose_name="درخواست الحاقیه")
    endorsement_notes = models.TextField(null=True, blank=True, verbose_name="شرح الحاقیه")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "بیمه‌نامه مسجد"
        verbose_name_plural = "بیمه‌نامه‌های مساجد"
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.tracking_code:
            self.tracking_code = generate_unique_tracking_code()
        if self.status == 'issued' and not self.issued_at:
            self.issued_at = timezone.now()
        if self.status == 'issued' and self.issued_at and not self.valid_until:
            self.valid_until = self.issued_at + timezone.timedelta(days=365)
        super().save(*args, **kwargs)

    @property
    def is_within_lock_period(self):
        if self.status in ['paid', 'issuing', 'payment_completed']:
            return True
        if self.status != 'issued':
            return False
        if not self.issued_at:
            return True
        return timezone.now() < self.issued_at + timezone.timedelta(days=365)

    @property
    def remaining_days(self):
        if not self.issued_at:
            return None
        remaining = self.issued_at + timezone.timedelta(days=365) - timezone.now()
        return max(0, remaining.days)

    @property
    def issued_at_jalali(self):
        return jalali_utils.to_jalali_date(self.issued_at)

    @property
    def start_date_jalali(self):
        if not self.issued_at:
            return None
        return jalali_utils.to_jalali_date(self.issued_at + timezone.timedelta(days=1))

    @property
    def valid_until_jalali(self):
        if self.valid_until:
            return jalali_utils.to_jalali_date(self.valid_until)
        if self.issued_at:
            return jalali_utils.to_jalali_date(self.issued_at + timezone.timedelta(days=365))
        return None

    def __str__(self):
        return f"{self.tracking_code} - {self.get_status_display()}"


class InsuranceDocument(models.Model):
    """مدل بارگذاری و ضمیمه کردن اسناد و مدارک به درخواست بیمه"""
    DOC_TYPES = [
        ('mosque_deed', 'سند مالکیت / وقف‌نامه رسمی'),
        ('national_card_boss', 'کارت ملی رئیس هیأت امنا'),
        ('national_card_secretary', 'کارت ملی دبیر هیأت امنا'),
        ('endorsment_letter', 'معرفی‌نامه رسمی ستاد رسیدگی به امور مساجد / اوقاف'),
        ('building_photos', 'تصاویر نمای ساختمان و کپسول‌های ایمنی'),
        ('servant_decree', 'احکام و گواهی فعالیت خادمین'),
    ]
    STATUS_CHOICES = [
        ('pending', 'در انتظار بررسی'),
        ('verified', 'تأیید شده'),
        ('rejected', 'رد شده / نیازمند اصلاح'),
    ]

    insurance = models.ForeignKey(Insurance, on_delete=models.CASCADE, related_name="documents", verbose_name="درخواست بیمه")
    name = models.CharField(max_length=255, verbose_name="عنوان فایل")
    doc_type = models.CharField(max_length=50, choices=DOC_TYPES, default='mosque_deed', verbose_name="نوع مدرک")
    file = models.FileField(upload_to='insurance_documents/', null=True, blank=True, verbose_name="فایل ضمیمه")
    file_size = models.CharField(max_length=50, blank=True, default="۱.۲ مگابایت", verbose_name="حجم فایل")
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='pending', verbose_name="وضعیت تایید مدرک")
    rejection_reason = models.TextField(blank=True, null=True, verbose_name="دلیل رد یا نقص مدرک")
    uploaded_at = models.DateTimeField(auto_now_add=True, verbose_name="تاریخ بارگذاری")

    class Meta:
        verbose_name = "مدرک ضمیمه"
        verbose_name_plural = "مدارک ضمیمه‌شده"

    def __str__(self):
        return f"{self.get_doc_type_display()} - {self.name}"


class Notification(models.Model):
    """مدل سیستم اعلان‌ها، پیامک‌ها و ایمیل‌های ارسالی به کاربران"""
    TYPE_CHOICES = [
        ('status_change', 'تغییر وضعیت درخواست'),
        ('expiry_reminder', 'یادآوری انقضای بیمه‌نامه'),
        ('special_offer', 'پیشنهاد و تخفیف ویژه'),
        ('payment', 'تراکنش بانکی و صدور'),
        ('system', 'اعلان سیستمی'),
    ]
    CHANNEL_CHOICES = [
        ('sms', 'پیامک'),
        ('email', 'ایمیل'),
        ('in_app', 'درون‌برنامه‌ای'),
        ('all', 'چندکاناله (پیامک و ایمیل)'),
    ]

    user = models.ForeignKey(Signup, on_delete=models.CASCADE, related_name="notifications", verbose_name="کاربر")
    insurance = models.ForeignKey(Insurance, on_delete=models.CASCADE, null=True, blank=True, related_name="notifications", verbose_name="درخواست بیمه مرتبط")
    title = models.CharField(max_length=200, verbose_name="عنوان اعلان")
    message = models.TextField(verbose_name="متن پیام")
    notif_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='status_change', verbose_name="نوع اعلان")
    channel = models.CharField(max_length=30, choices=CHANNEL_CHOICES, default='sms', verbose_name="کانال ارسال")
    sms_number = models.CharField(max_length=20, null=True, blank=True, verbose_name="شماره موبایل گیرنده")
    email_address = models.EmailField(null=True, blank=True, verbose_name="آدرس ایمیل گیرنده")
    sender = models.CharField(max_length=100, default="سامانه ۳۰۰۰۷۷۷ (بیمه مساجد)", verbose_name="فرستنده")
    is_read = models.BooleanField(default=False, verbose_name="خوانده شده")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="زمان ارسال")

    class Meta:
        verbose_name = "اعلان و پیامک"
        verbose_name_plural = "صندوق اعلان‌ها و پیامک‌ها"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.get_channel_display()})"


class EndorsementRequest(models.Model):
    """
    مدل رسمی درخواست الحاقیه بیمه‌نامه مسجد
    """
    TYPE_CHOICES = [
        ('area_increase', 'افزایش یا تغییر متراژ زیربنا و ساختمان'),
        ('servants_update', 'تغییر، افزایش یا جایگزینی خادمین مسجد'),
        ('coverage_increase', 'افزایش سقف تعهدات و پوشش‌های مالی و جانی'),
        ('trustees_change', 'تغییر در اعضای هیأت امنا (رئیس یا دبیر)'),
        ('other', 'سایر اصلاحات فنی و حقوقی'),
    ]

    STATUS_CHOICES = [
        ('pending', 'در انتظار بررسی و تأیید پشتیبان'),
        ('approved', 'تأیید شده و الحاقیه رسمی صادر گردید'),
        ('rejected', 'رد درخواست الحاقیه'),
    ]

    insurance = models.ForeignKey(Insurance, on_delete=models.CASCADE, related_name="endorsements", verbose_name="بیمه‌نامه مرجع")
    requested_by = models.ForeignKey(Signup, on_delete=models.CASCADE, related_name="endorsement_requests", verbose_name="کاربر ثبت‌کننده")
    endorsement_number = models.CharField(max_length=80, blank=True, null=True, verbose_name="شماره الحاقیه رسمی")
    request_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='area_increase', verbose_name="نوع تغییر الحاقیه")
    details = models.TextField(verbose_name="شرح کامل درخواست تغییرات")
    attached_document = models.FileField(upload_to='endorsements/', null=True, blank=True, verbose_name="مدرک موید تغییرات (صورتجلسه/کروکی)")

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='pending', verbose_name="وضعیت بررسی")
    admin_notes = models.TextField(blank=True, null=True, verbose_name="یادداشت و پاسخ کارشناس پشتیبانی")
    premium_difference = models.IntegerField(default=0, verbose_name="مابه‌التفاوت حق بیمه (تومان)")

    created_at = models.DateTimeField(auto_now_add=True, verbose_name="تاریخ ثبت درخواست")
    reviewed_at = models.DateTimeField(null=True, blank=True, verbose_name="تاریخ بررسی پشتیبان")

    class Meta:
        verbose_name = "درخواست الحاقیه بیمه‌نامه"
        verbose_name_plural = "درخواست‌های الحاقیه بیمه‌نامه‌ها"
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if self.status == 'approved' and not self.endorsement_number:
            count = EndorsementRequest.objects.filter(insurance=self.insurance, status='approved').count() + 1
            self.endorsement_number = f"الحاقیه {count} - {self.insurance.tracking_code}"
            self.reviewed_at = timezone.now()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.get_request_type_display()} - {self.insurance.tracking_code} ({self.get_status_display()})"
