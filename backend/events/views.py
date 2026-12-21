from typing import ClassVar

from django.db import IntegrityError, models, transaction
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Cast
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, extend_schema_view, inline_serializer
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAdminUser
from rest_framework.response import Response

from .models import Category, Event
from .serializers import CategorySerializer, EventSerializer, Filters


class CatalogueViewSet(viewsets.ModelViewSet):
    http_method_names: ClassVar = ["get", "post", "patch", "delete", "head", "options"]
    lookup_value_regex = "[0-9]{1,18}"

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsAdminUser()]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                {
                    "detail": "This record is in use. Remove the association or deactivate the event instead."
                }
            )


class CategoryViewSet(CatalogueViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save()
        except IntegrityError:
            raise ValidationError({"name": "This category already exists."})

    perform_update = perform_create


class EventPages(PageNumberPagination):
    page_size = 9


@extend_schema_view(list=extend_schema(parameters=[Filters]))
class EventViewSet(CatalogueViewSet):
    serializer_class = EventSerializer
    pagination_class = EventPages
    queryset = Event.objects.all()

    def get_queryset(self):
        events = Event.objects.with_inventory().order_by("starts_at", "id")
        if self.request.method not in SAFE_METHODS:
            return events
        params = Filters(data=self.request.query_params)
        params.is_valid(raise_exception=True)
        filters = params.validated_data
        if filters["manage"]:
            if not self.request.user.is_staff:
                raise PermissionDenied()
        else:
            events = events.public()
        if self.action != "list":
            return events

        if query := filters.get("q"):
            events = events.filter(
                models.Q(title__icontains=query) | models.Q(venue__icontains=query)
            )
        if category := filters.get("category"):
            events = events.filter(category_id=category)
        if ids := filters.get("ids"):
            events = events.filter(pk__in=ids.split(","))
        if date := filters.get("date"):
            # PostgreSQL converts each timestamp to the venue's local date before filtering.
            local = models.Func(
                models.F("timezone"),
                models.F("starts_at"),
                function="timezone",
                output_field=models.DateTimeField(),
            )
            events = events.alias(venue_date=Cast(local, models.DateField())).filter(
                venue_date=date
            )
        if filters["sort"] != "date":
            events = events.order_by(filters["sort"], "starts_at", "id")
        return events

    @extend_schema(
        responses=inline_serializer(
            "HomeProgramme",
            {
                "highlights": EventSerializer(many=True),
                "picks": EventSerializer(many=True),
                "upcoming": EventSerializer(many=True),
            },
        )
    )
    @action(detail=False, pagination_class=None)
    def programme(self, request):
        public = Event.objects.public().with_inventory().order_by("starts_at", "id")
        highlights = list(public.order_by("-featured", "starts_at", "id")[:3])
        picks = list(public.exclude(pk__in=[event.pk for event in highlights])[:3])
        return Response(
            {
                "highlights": EventSerializer(highlights, many=True).data,
                "picks": EventSerializer(picks, many=True).data,
                "upcoming": EventSerializer(public[:6], many=True).data,
            }
        )

    def perform_create(self, serializer):
        # Re-read the seat totals and category after each write.
        event = serializer.save()
        serializer.instance = Event.objects.with_inventory().get(pk=event.pk)

    perform_update = perform_create

    def get_object(self):
        if self.request.method in ("PATCH", "DELETE"):
            # Lock just the event, not the aggregate query used for public lists.
            return get_object_or_404(Event.objects.select_for_update(), pk=self.kwargs["pk"])
        return super().get_object()

    @transaction.atomic
    def partial_update(self, *args, **kwargs):
        return super().partial_update(*args, **kwargs)

    @transaction.atomic
    def destroy(self, *args, **kwargs):
        return super().destroy(*args, **kwargs)
