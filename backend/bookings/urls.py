from django.urls import path, re_path
from rest_framework.routers import SimpleRouter

from .extras import Attendance, BookingCalendar, PromoQuote, Promotions, Reviews
from .seating import Seating
from .views import Reservations

router = SimpleRouter(use_regex_path=False)
router.register("bookings", Reservations, basename="booking")
router.register("promotions", Promotions, basename="promotion")
urlpatterns = [
    path("promotions/quote/", PromoQuote.as_view()),
    path("bookings/<uuid:public_id>/calendar/", BookingCalendar.as_view()),
    path("bookings/<uuid:public_id>/attendance/", Attendance.as_view()),
    path("events/<int:event_id>/reviews/", Reviews.as_view()),
    re_path(r"^seating/(?P<event_id>[0-9]{1,18})/$", Seating.as_view()),
    *router.urls,
]
