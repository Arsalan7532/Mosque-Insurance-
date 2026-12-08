from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('forms', '0008_alter_buildinginformation_registration'),
        ('Insurance', '0008_insurance_issued_at_insurance_valid_until'),
    ]

    operations = [
        migrations.AddField(
            model_name='insurance',
            name='endorsement_notes',
            field=models.TextField(blank=True, null=True, verbose_name='شرح الحاقیه'),
        ),
        migrations.AddField(
            model_name='insurance',
            name='endorsement_requested',
            field=models.BooleanField(default=False, verbose_name='درخواست الحاقیه'),
        ),
        migrations.AddField(
            model_name='insurance',
            name='policy_number',
            field=models.CharField(blank=True, max_length=60, null=True, unique=True, verbose_name='شماره بیمه‌نامه'),
        ),
        migrations.AddField(
            model_name='insurance',
            name='tracking_code',
            field=models.CharField(blank=True, max_length=50, null=True, unique=True, verbose_name='کد رهگیری'),
        ),
        migrations.CreateModel(
            name='EndorsementRequest',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('endorsement_number', models.CharField(blank=True, max_length=80, null=True, verbose_name='شماره الحاقیه رسمی')),
                ('request_type', models.CharField(choices=[('area_increase', 'افزایش یا تغییر متراژ زیربنا و ساختمان'), ('servants_update', 'تغییر، افزایش یا جایگزینی خادمین مسجد'), ('coverage_increase', 'افزایش سقف تعهدات و پوشش‌های مالی و جانی'), ('trustees_change', 'تغییر در اعضای هیأت امنا (رئیس یا دبیر)'), ('other', 'سایر اصلاحات فنی و حقوقی')], default='area_increase', max_length=50, verbose_name='نوع تغییر الحاقیه')),
                ('details', models.TextField(verbose_name='شرح کامل درخواست تغییرات')),
                ('attached_document', models.FileField(blank=True, null=True, upload_to='endorsements/', verbose_name='مدرک موید تغییرات (صورتجلسه/کروکی)')),
                ('status', models.CharField(choices=[('pending', 'در انتظار بررسی و تأیید پشتیبان'), ('approved', 'تأیید شده و الحاقیه رسمی صادر گردید'), ('rejected', 'رد درخواست الحاقیه')], default='pending', max_length=30, verbose_name='وضعیت بررسی')),
                ('admin_notes', models.TextField(blank=True, null=True, verbose_name='یادداشت و پاسخ کارشناس پشتیبانی')),
                ('premium_difference', models.IntegerField(default=0, verbose_name='مابه‌التفاوت حق بیمه (تومان)')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاریخ ثبت درخواست')),
                ('reviewed_at', models.DateTimeField(blank=True, null=True, verbose_name='تاریخ بررسی پشتیبان')),
                ('insurance', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='endorsements', to='Insurance.insurance', verbose_name='بیمه‌نامه مرجع')),
                ('requested_by', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='endorsement_requests', to='forms.signup', verbose_name='کاربر ثبت‌کننده')),
            ],
            options={
                'verbose_name': 'درخواست الحاقیه بیمه‌نامه',
                'verbose_name_plural': 'درخواست‌های الحاقیه بیمه‌نامه‌ها',
                'ordering': ['-created_at'],
            },
        ),
        migrations.CreateModel(
            name='InsuranceDocument',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=255, verbose_name='عنوان فایل')),
                ('doc_type', models.CharField(choices=[('mosque_deed', 'سند مالکیت / وقف‌نامه رسمی'), ('national_card_boss', 'کارت ملی رئیس هیأت امنا'), ('national_card_secretary', 'کارت ملی دبیر هیأت امنا'), ('endorsment_letter', 'معرفی‌نامه رسمی ستاد رسیدگی به امور مساجد / اوقاف'), ('building_photos', 'تصاویر نمای ساختمان و کپسول‌های ایمنی'), ('servant_decree', 'احکام و گواهی فعالیت خادمین')], default='mosque_deed', max_length=50, verbose_name='نوع مدرک')),
                ('file', models.FileField(blank=True, null=True, upload_to='insurance_documents/', verbose_name='فایل ضمیمه')),
                ('file_size', models.CharField(blank=True, default='۱.۲ مگابایت', max_length=50, verbose_name='حجم فایل')),
                ('status', models.CharField(choices=[('pending', 'در انتظار بررسی'), ('verified', 'تأیید شده'), ('rejected', 'رد شده / نیازمند اصلاح')], default='pending', max_length=30, verbose_name='وضعیت تایید مدرک')),
                ('rejection_reason', models.TextField(blank=True, null=True, verbose_name='دلیل رد یا نقص مدرک')),
                ('uploaded_at', models.DateTimeField(auto_now_add=True, verbose_name='تاریخ بارگذاری')),
                ('insurance', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='documents', to='Insurance.insurance', verbose_name='درخواست بیمه')),
            ],
            options={
                'verbose_name': 'مدرک ضمیمه',
                'verbose_name_plural': 'مدارک ضمیمه‌شده',
            },
        ),
        migrations.CreateModel(
            name='Notification',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=200, verbose_name='عنوان اعلان')),
                ('message', models.TextField(verbose_name='متن پیام')),
                ('notif_type', models.CharField(choices=[('status_change', 'تغییر وضعیت درخواست'), ('expiry_reminder', 'یادآوری انقضای بیمه‌نامه'), ('special_offer', 'پیشنهاد و تخفیف ویژه'), ('payment', 'تراکنش بانکی و صدور'), ('system', 'اعلان سیستمی')], default='status_change', max_length=50, verbose_name='نوع اعلان')),
                ('channel', models.CharField(choices=[('sms', 'پیامک'), ('email', 'ایمیل'), ('in_app', 'درون‌برنامه‌ای'), ('all', 'چندکاناله (پیامک و ایمیل)')], default='sms', max_length=30, verbose_name='کانال ارسال')),
                ('sms_number', models.CharField(blank=True, max_length=20, null=True, verbose_name='شماره موبایل گیرنده')),
                ('email_address', models.EmailField(blank=True, max_length=254, null=True, verbose_name='آدرس ایمیل گیرنده')),
                ('sender', models.CharField(default='سامانه ۳۰۰۰۷۷۷ (بیمه مساجد)', max_length=100, verbose_name='فرستنده')),
                ('is_read', models.BooleanField(default=False, verbose_name='خوانده شده')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='زمان ارسال')),
                ('insurance', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='Insurance.insurance', verbose_name='درخواست بیمه مرتبط')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='notifications', to='forms.signup', verbose_name='کاربر')),
            ],
            options={
                'verbose_name': 'اعلان و پیامک',
                'verbose_name_plural': 'صندوق اعلان‌ها و پیامک‌ها',
                'ordering': ['-created_at'],
            },
        ),
    ]
