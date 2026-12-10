from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('Insurance', '0010_remove_policy_number_add_loginbanner'),
    ]

    operations = [
        migrations.AlterField(
            model_name='loginbanner',
            name='link',
            field=models.CharField(
                blank=True,
                default='',
                help_text='لینک منحصر‌به‌فرد برای این بنر (شروع با https://، http:// یا مسیر داخلی /)',
                max_length=500,
                verbose_name='لینک اختصاصی بنر (اختیاری)',
            ),
        ),
        migrations.AlterField(
            model_name='insurance',
            name='status',
            field=models.CharField(
                choices=[
                    ('pending_review', 'در انتظار بررسی'),
                    ('action_required', 'نیاز به اصلاح مدارک'),
                    ('approved', 'تأیید شده'),
                    ('paid', 'پرداخت شده'),
                    ('issuing', 'در صف صدور'),
                    ('issued', 'بیمه‌نامه فعال'),
                    ('rejected', 'رد شده'),
                    ('payment_completed', 'پرداخت شد (در صف صدور)'),
                    ('failed', 'ناموفق'),
                ],
                default='pending_review',
                max_length=50,
                verbose_name='وضعیت پرونده',
            ),
        ),
    ]
