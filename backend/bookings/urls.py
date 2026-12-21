from rest_framework.routers import SimpleRouter

from .views import Reservations

router = SimpleRouter(use_regex_path=False)
router.register("bookings", Reservations, basename="booking")
urlpatterns = router.urls
