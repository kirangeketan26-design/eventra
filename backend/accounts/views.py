from datetime import timedelta
from typing import ClassVar

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as PasswordError
from django.core.mail import send_mail
from django.db import IntegrityError, connection, transaction
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .authentication import SessionJWTAuthentication
from .models import LoginSession, User
from .serializers import EmailInput, LoginInput, Profile, RegisterInput, ResetInput, SessionOutput

COOKIE = "eventra_refresh"
COOKIE_PATH = "/api/v1/auth/"


def read(serializer, request):
    form = serializer(data=request.data)
    form.is_valid(raise_exception=True)
    return form.validated_data


def session_response(user, remember, status=200):
    # The browser sends the refresh cookie only to account endpoints.
    duration = timedelta(days=14) if remember else timedelta(hours=12)
    token = RefreshToken.for_user(user)
    token.set_exp(lifetime=duration)
    token["sid"] = token["jti"]
    LoginSession.objects.filter(user=user, expires_at__lte=timezone.now()).delete()
    LoginSession.objects.create(id=token["sid"], user=user, expires_at=timezone.now() + duration)
    response = Response(
        {"user": Profile(user).data, "access": str(token.access_token)}, status=status
    )
    response.set_cookie(
        COOKIE,
        str(token),
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite="Strict",
        path=COOKIE_PATH,
        max_age=int(duration.total_seconds()) if remember else None,
    )
    return response


@method_decorator(never_cache, name="dispatch")
@method_decorator(csrf_protect, name="dispatch")
class PublicView(APIView):
    # Even login needs a CSRF check because it sets a browser cookie.
    authentication_classes: ClassVar = []
    permission_classes: ClassVar = [AllowAny]


class Health(PublicView):
    @extend_schema(
        responses=inline_serializer("HealthStatus", {"ready": serializers.BooleanField()})
    )
    def get(self, request):
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        get_token(request)  # Issue the CSRF cookie before the first form submission.
        return Response({"ready": True})


class Bootstrap(PublicView):
    @extend_schema(
        responses=inline_serializer("SessionHint", {"has_cookie": serializers.BooleanField()})
    )
    def get(self, request):
        # A new visitor needs a CSRF token but has no session to refresh.
        get_token(request)
        return Response({"has_cookie": COOKIE in request.COOKIES})


class Register(PublicView):
    throttle_scope = "register"

    @extend_schema(request=RegisterInput, responses={201: SessionOutput})
    @transaction.atomic
    def post(self, request):
        data = read(RegisterInput, request)
        remember = data.pop("remember")
        try:
            # Only fields explicitly listed by RegisterInput reach create_user.
            with transaction.atomic():
                user = User.objects.create_user(**data)
        except IntegrityError:
            if User.objects.filter(email__iexact=data["email"]).exists():
                raise ValidationError(
                    {"email": ["This email is already registered. Try signing in."]}
                )
            raise
        return session_response(user, remember, 201)


class Login(PublicView):
    throttle_scope = "login"

    @extend_schema(request=LoginInput, responses=SessionOutput)
    def post(self, request):
        data = read(LoginInput, request)
        user = authenticate(request, email=data["email"], password=data["password"])
        if user is None:
            return Response({"detail": "The email or password is incorrect."}, status=401)
        return session_response(user, data["remember"])


class Refresh(PublicView):
    @extend_schema(request=None, responses=SessionOutput)
    def post(self, request):
        try:
            token = RefreshToken(request.COOKIES.get(COOKIE, ""))
            user = SessionJWTAuthentication().get_user(token)
        except TokenError, AuthenticationFailed:
            return Response({"detail": "Please sign in again."}, status=401)
        return Response({"access": str(token.access_token), "user": Profile(user).data})


class Logout(PublicView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        try:
            token = RefreshToken(request.COOKIES.get(COOKIE, ""))
            LoginSession.objects.filter(pk=token["sid"]).delete()
        except TokenError:
            pass  # Expired cookies should also be removed.
        response = Response(status=204)
        response.delete_cookie(COOKIE, path=COOKIE_PATH, samesite="Strict")
        return response


class RequestReset(PublicView):
    throttle_scope = "reset"

    @extend_schema(request=EmailInput, responses={204: None})
    def post(self, request):
        user = User.objects.filter(email=read(EmailInput, request)["email"], is_active=True).first()
        if user:
            token = default_token_generator.make_token(user)
            # The fragment stays in the browser instead of appearing in access logs.
            link = f"{settings.WEB_ORIGIN}/reset#{user.pk}/{token}"
            send_mail(
                "Reset your ÉVENTRA password",
                f"Open this link within 30 minutes to choose a new password:\n{link}\n"
                "If you did not request this change, ignore this message.",
                None,
                [user.email],
            )
        response = Response(status=204)
        if settings.DEBUG and ".filebased." in settings.EMAIL_BACKEND:
            response["X-Local-Mail"] = "true"
        return response


class Reset(PublicView):
    throttle_scope = "reset"

    @extend_schema(request=ResetInput, responses={204: None})
    @transaction.atomic
    def post(self, request):
        data = read(ResetInput, request)
        user = User.objects.select_for_update().filter(pk=data["uid"], is_active=True).first()
        if not user or not default_token_generator.check_token(user, data["token"]):
            raise ValidationError(
                {"detail": "This link is invalid or expired. Request a new link."}
            )
        try:
            validate_password(data["password"], user)
        except PasswordError as exc:
            raise ValidationError({"password": exc.messages})
        user.set_password(data["password"])
        user.save(update_fields=["password"])
        user.logins.all().delete()
        return Response(status=204)


@method_decorator(never_cache, name="dispatch")
class Me(APIView):
    @extend_schema(responses=Profile)
    def get(self, request):
        return Response(Profile(request.user).data)

    @extend_schema(request=Profile, responses=Profile)
    def patch(self, request):
        # Only the display name is editable. Role and email are read-only.
        form = Profile(request.user, data=request.data, partial=True)
        form.is_valid(raise_exception=True)
        # Save only the name. A simultaneous password change must not be overwritten.
        if "name" in form.validated_data:
            request.user.name = form.validated_data["name"]
            request.user.save(update_fields=["name"])
        return Response(Profile(request.user).data)


class StaffAccess(APIView):
    permission_classes: ClassVar = [IsAdminUser]

    @extend_schema(responses={204: None})
    def get(self, request):
        return Response(status=204)
