from rest_framework.routers import SimpleRouter

from .views import CategoryViewSet, EventViewSet

router = SimpleRouter()
router.register("categories", CategoryViewSet)
router.register("events", EventViewSet)
urlpatterns = router.urls
