from bookings.extras import deliver
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Retry queued booking emails."

    def handle(self, *args, **options):
        deliver()
