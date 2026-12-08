import os

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand, CommandError

from forms.models import Signup


class Command(BaseCommand):
    help = 'Creates or updates the Django superuser and portal Signup account from environment variables.'

    def handle(self, *args, **options):
        username = os.environ.get('DJANGO_ADMIN_USERNAME', '').strip()
        password = os.environ.get('DJANGO_ADMIN_PASSWORD', '').strip()
        email = os.environ.get('DJANGO_ADMIN_EMAIL', 'admin@bimemasajed.com').strip()

        if not username or not password:
            raise CommandError(
                'DJANGO_ADMIN_USERNAME and DJANGO_ADMIN_PASSWORD environment variables are required.'
            )

        User = get_user_model()
        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'is_staff': True,
                'is_superuser': True,
                'is_active': True,
            },
        )
        user.email = email
        user.is_staff = True
        user.is_superuser = True
        user.is_active = True
        user.set_password(password)
        user.save()

        signup, _ = Signup.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'password': make_password(password),
            },
        )
        signup.email = email
        signup.password = make_password(password)
        signup.save()

        action = 'Created' if created else 'Updated'
        self.stdout.write(
            self.style.SUCCESS(f'{action} Django superuser and portal account "{username}" successfully.')
        )
