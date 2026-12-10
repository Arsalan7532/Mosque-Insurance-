from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('Insurance', '0012_loginannouncement'),
    ]

    operations = [
        migrations.AlterField(
            model_name='insurance',
            name='policy_image',
            field=models.FileField(
                blank=True,
                null=True,
                upload_to='insurance_policies/',
                verbose_name='فایل/تصویر بیمه‌نامه رسمی (PDF یا تصویر)',
            ),
        ),
    ]
