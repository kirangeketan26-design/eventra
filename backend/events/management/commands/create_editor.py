"""Create a catalogue editor locally without granting Django superuser access."""

from getpass import getpass

from accounts.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    help = "Create a new staff login for event management."

    @transaction.atomic
    def handle(self, *args, **options):
        name = input("Full name: ").strip()
        email = input("Email: ").strip().lower()
        user = User(name=name, email=email, is_staff=True)
        try:
            user.full_clean(exclude=["password"])
            password = getpass("New password: ")
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages))
        if len(password) > 256 or password != getpass("Confirm password: "):
            raise CommandError("Passwords must match and be at most 256 characters.")
        user.set_password(password)
        user.save()
        self.stdout.write("Editor created. Sign in at /manage.")
