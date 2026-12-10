from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('Insurance', '0009_insurance_extras'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='insurance',
            name='policy_number',
        ),
        migrations.CreateModel(
            name='LoginBanner',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=150, verbose_name='عنوان بنر')),
                ('image', models.ImageField(upload_to='login_banners/', verbose_name='تصویر بنر (نسبت ۴ به ۱، مثلاً ۸۰۰×۲۰۰)')),
                ('link', models.URLField(blank=True, null=True, verbose_name='لینک مقصد (اختیاری)')),
                ('order', models.PositiveIntegerField(default=0, verbose_name='ترتیب نمایش')),
                ('is_active', models.BooleanField(default=True, verbose_name='فعال')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاریخ ایجاد')),
            ],
            options={
                'verbose_name': 'بنر اسلایدر صفحه ورود',
                'verbose_name_plural': 'بنرهای اسلایدر صفحه ورود',
                'ordering': ['order', '-created_at'],
            },
        ),
    ]
