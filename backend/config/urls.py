from accounts import views
from django.conf import settings
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from events.contact import Contact

api = [
    path("admin/", include("operations.urls")),
    path("", include("events.urls")),
    path("", include("bookings.urls")),
    path("health/", views.Health.as_view()),
    path("contact/", Contact.as_view()),
    path("auth/bootstrap/", views.Bootstrap.as_view()),
    path("auth/register/", views.Register.as_view()),
    path("auth/login/", views.Login.as_view()),
    path("auth/refresh/", views.Refresh.as_view()),
    path("auth/logout/", views.Logout.as_view()),
    path("auth/forgot/", views.RequestReset.as_view()),
    path("auth/reset/", views.Reset.as_view()),
    path("me/", views.Me.as_view()),
    path("staff/access/", views.StaffAccess.as_view()),
]


def event_media(request, path):
    return serve(request, path, document_root=settings.MEDIA_ROOT)


def spa(request):
    # React handles page routes. Unknown API routes still return a server 404.
    index = settings.SPA_ROOT / "index.html"
    if not index.is_file():
        raise Http404
    return FileResponse(index.open("rb"), content_type="text/html")


urlpatterns = [
    re_path(r"^api/media/(?P<path>events/[a-f0-9]{32}\.webp)$", event_media),
    path("api/v1/", include(api)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
]
if not settings.DEBUG:
    urlpatterns.append(re_path(r"^(?!api/|static/|assets/|programme/).*$", spa))
