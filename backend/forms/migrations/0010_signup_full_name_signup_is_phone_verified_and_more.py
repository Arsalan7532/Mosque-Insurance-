from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('forms', '0009_alter_mainregistration_created_phone'),
    ]

    operations = [
        migrations.AlterModelOptions(
            name='signup',
            options={'verbose_name': 'کاربران', 'verbose_name_plural': 'کاربران'},
        ),
        migrations.AddField(
            model_name='signup',
            name='full_name',
            field=models.CharField(
                blank=True,
                default='',
                max_length=120,
                verbose_name='نام و نام خانوادگی نماینده مسجد',
            ),
        ),
        migrations.AddField(
            model_name='signup',
            name='is_phone_verified',
            field=models.BooleanField(default=False, verbose_name='تلفن همراه تأیید شده'),
        ),
        migrations.AddField(
            model_name='signup',
            name='phone',
            field=models.CharField(
                blank=True,
                db_index=True,
                default='',
                max_length=11,
                verbose_name='تلفن همراه',
            ),
        ),
        migrations.CreateModel(
            name='OtpCode',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('username', models.CharField(blank=True, default='', max_length=40, verbose_name='نام کاربری')),
                ('phone', models.CharField(db_index=True, max_length=11, verbose_name='شماره تلفن همراه')),
                (
                    'purpose',
                    models.CharField(
                        choices=[
                            ('signup', 'تأیید ثبت‌نام'),
                            ('login', 'ورود یکبار مصرف'),
                            ('reset_password', 'بازیابی رمز عبور'),
                        ],
                        db_index=True,
                        max_length=20,
                        verbose_name='نوع درخواست',
                    ),
                ),
                ('code', models.CharField(max_length=20, verbose_name='کد تأیید')),
                ('code_hash', models.CharField(max_length=128, verbose_name='هش امنیتی کد')),
                ('payload_json', models.TextField(blank=True, default='', verbose_name='داده موقت ثبت‌نام')),
                ('attempts', models.PositiveSmallIntegerField(default=0, verbose_name='تعداد تلاش ناموفق')),
                ('is_verified', models.BooleanField(default=False, verbose_name='تأیید شده')),
                ('consumed', models.BooleanField(default=False, verbose_name='مصرف شده')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='زمان ارسال')),
                ('expires_at', models.DateTimeField(verbose_name='زمان انقضا')),
                ('verified_at', models.DateTimeField(blank=True, null=True, verbose_name='زمان تأیید')),
                (
                    'user',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='otp_codes',
                        to='forms.signup',
                        verbose_name='کاربر',
                    ),
                ),
            ],
            options={
                'verbose_name': 'کد تأیید پیامکی (OTP)',
                'verbose_name_plural': 'کدهای تأیید پیامکی (OTP)',
                'ordering': ('-created_at',),
            },
        ),
    ]
