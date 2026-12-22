import django.core.validators
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('forms', '0008_alter_buildinginformation_registration'),
    ]

    operations = [
        migrations.AlterField(
            model_name='mainregistration',
            name='created_phone',
            field=models.CharField(
                blank=True,
                default='',
                max_length=11,
                null=True,
                validators=[django.core.validators.MinLengthValidator(11)],
                verbose_name='تلفن موبایل',
            ),
        ),
    ]
