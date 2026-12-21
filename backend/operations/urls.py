from django.urls import path

from . import views

urlpatterns = [
    path("stats/", views.Stats.as_view()),
    path("users/", views.Users.as_view()),
    path("bookings/", views.StaffOrders.as_view()),
    path("bookings/<uuid:public_id>/", views.OrderDetail.as_view()),
    path("event-options/", views.Options.as_view()),
    path("reports/", views.Reports.as_view()),
    path("reports/export/", views.Export.as_view()),
]
