from django.db import migrations, models


def seed_initial_announcements(apps, schema_editor):
    LoginAnnouncement = apps.get_model('Insurance', 'LoginAnnouncement')
    if LoginAnnouncement.objects.exists():
        return
    defaults = [
        (1, 'ثبت‌نام و صدور آنلاین بیمه‌نامه جامع مساجد و اماکن متبرکه برای سال جاری آغاز شد.'),
        (2, 'مساجد دارای بیمه‌نامه فعال می‌توانند درخواست الحاقیه خود را از بخش «بیمه‌های من» ثبت نمایند.'),
        (3, 'پشتیبانی و پاسخگویی به نمایندگان محترم مساجد در روزهای کاری از ساعت ۸ تا ۱۶ فعال است.'),
    ]
    for order, text in defaults:
        LoginAnnouncement.objects.create(text=text, order=order, is_active=True)


class Migration(migrations.Migration):

    dependencies = [
        ('Insurance', '0011_alter_loginbanner_link'),
    ]

    operations = [
        migrations.CreateModel(
            name='LoginAnnouncement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                (
                    'text',
                    models.CharField(
                        help_text='متن کوتاه و تک‌خطی جهت نمایش در نوار اطلاعیه بالای صفحه ورود (پیشنهاد: ۲ تا ۳ اطلاعیه فعال)',
                        max_length=280,
                        verbose_name='متن اطلاعیه (تک‌خطی)',
                    ),
                ),
                ('order', models.PositiveIntegerField(default=0, verbose_name='ترتیب نمایش')),
                ('is_active', models.BooleanField(default=True, verbose_name='فعال')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاریخ ایجاد')),
            ],
            options={
                'verbose_name': 'اطلاعیه صفحه ورود',
                'verbose_name_plural': 'اطلاعیه‌های صفحه ورود',
                'ordering': ['order', '-created_at'],
            },
        ),
        migrations.RunPython(seed_initial_announcements, migrations.RunPython.noop),
    ]
