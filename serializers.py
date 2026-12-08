from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Achievement, Grant, SavedItem, StudentProfile, University


class UniversitySerializer(serializers.ModelSerializer):
    class Meta:
        model = University
        fields = "__all__"


class GrantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Grant
        fields = "__all__"


class AchievementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Achievement
        fields = ["id", "category", "text"]


class SavedItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedItem
        fields = ["id", "item_type", "item_id", "checklist", "essay_status", "essay_draft", "created_at"]
        read_only_fields = ["id", "created_at"]


class StudentProfileSerializer(serializers.ModelSerializer):
    achievements = AchievementSerializer(many=True, required=False)

    class Meta:
        model = StudentProfile
        fields = ["id", "name", "gpa", "budget", "specialty", "countries", "levels", "exams", "achievements"]

    def update(self, instance, validated_data):
        achievements_data = validated_data.pop("achievements", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if achievements_data is not None:
            instance.achievements.all().delete()
            Achievement.objects.bulk_create(
                [Achievement(profile=instance, **a) for a in achievements_data]
            )
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ["username", "password", "email"]

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data["username"],
            password=validated_data["password"],
            email=validated_data.get("email", ""),
        )
        # StudentProfile создаётся автоматически сигналом post_save в core/models.py
        return user
