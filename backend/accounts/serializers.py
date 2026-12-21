from typing import ClassVar

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import User


class Profile(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields: ClassVar = ["id", "email", "name", "role", "date_joined"]
        read_only_fields: ClassVar = ["email", "date_joined"]

    def get_role(self, user) -> str:
        return "Admin" if user.is_staff else "Member"


class EmailInput(serializers.Serializer):
    email = serializers.EmailField(max_length=254)

    def validate_email(self, email):
        return email.lower()


class LoginInput(EmailInput):
    password = serializers.CharField(trim_whitespace=False, max_length=256, write_only=True)
    remember = serializers.BooleanField(default=False)


class RegisterInput(LoginInput):
    name = serializers.CharField(max_length=100)

    def validate(self, attrs):
        from django.core.exceptions import ValidationError

        try:
            validate_password(attrs["password"], User(email=attrs["email"], name=attrs["name"]))
        except ValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages})
        return attrs


class ResetInput(serializers.Serializer):
    uid = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(trim_whitespace=False, max_length=256, write_only=True)


class SessionOutput(serializers.Serializer):
    access = serializers.CharField()
    user = Profile()
