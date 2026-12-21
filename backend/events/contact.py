"""Forward a support message to the configured inbox, never to a visitor-supplied recipient."""

from accounts.views import PublicView
from django.conf import settings
from django.core.mail import EmailMessage
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.response import Response


class ContactInput(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    message = serializers.CharField(max_length=2000)


class Contact(PublicView):
    throttle_scope = "contact"

    @extend_schema(
        request=ContactInput,
        responses=inline_serializer("ContactStatus", {"local": serializers.BooleanField()}),
    )
    def post(self, request):
        form = ContactInput(data=request.data)
        form.is_valid(raise_exception=True)
        local = ".filebased." in settings.EMAIL_BACKEND
        if not local and settings.SUPPORT_EMAIL.endswith(".example"):
            return Response({"detail": "Support email is not configured."}, status=503)
        email = form.validated_data["email"]
        EmailMessage(
            "ÉVENTRA support request",
            f"From {email}\n\n{form.validated_data['message']}",
            to=[settings.SUPPORT_EMAIL],
            reply_to=[email],
        ).send()
        return Response({"local": local})
