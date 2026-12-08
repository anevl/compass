from django.contrib.auth.models import User
from rest_framework import filters, generics, permissions, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from . import scoring
from .models import Grant, SavedItem, University
from .serializers import (
    GrantSerializer,
    RegisterSerializer,
    SavedItemSerializer,
    StudentProfileSerializer,
    UniversitySerializer,
)


class UniversityViewSet(viewsets.ReadOnlyModelViewSet):
    """Публичный каталог университетов. Поддерживает ?country=..&specialty=.. """
    queryset = University.objects.all()
    serializer_class = UniversitySerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "country", "city"]
    ordering_fields = ["tuition", "min_gpa", "min_ielts", "deadline"]

    def get_queryset(self):
        qs = super().get_queryset()
        country = self.request.query_params.get("country")
        level = self.request.query_params.get("level")
        if country:
            qs = qs.filter(country=country)
        if level:
            qs = [u for u in qs if level in u.levels]  # JSONField contains-check
        return qs


class GrantViewSet(viewsets.ReadOnlyModelViewSet):
    """Публичный каталог грантов."""
    queryset = Grant.objects.all()
    serializer_class = GrantSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "country", "org"]
    ordering_fields = ["min_gpa", "min_ielts", "deadline"]


class RegisterView(generics.CreateAPIView):
    """POST {username, password, email?} -> {token, username}.
    Создаёт пользователя Django + пустой StudentProfile."""
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "username": user.username}, status=201)


class ProfileView(generics.RetrieveUpdateAPIView):
    """GET/PATCH/PUT профиль текущего авторизованного пользователя."""
    serializer_class = StudentProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user.profile


class SavedItemViewSet(viewsets.ModelViewSet):
    """CRUD по избранным вузам/грантам текущего пользователя
    (сохранение, чек-лист документов, статус и черновик эссе)."""
    serializer_class = SavedItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return self.request.user.profile.saved_items.all()

    def perform_create(self, serializer):
        serializer.save(profile=self.request.user.profile)


class MatchScoresView(APIView):
    """GET -> {"universities": [{id, score, parts}], "grants": [...]}
    Расчёт выполняется на backend через pandas (core/scoring.py) на основе
    сохранённого профиля текущего пользователя."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile_obj = request.user.profile
        profile = {
            "gpa": profile_obj.gpa,
            "budget": profile_obj.budget,
            "specialty": profile_obj.specialty,
            "countries": profile_obj.countries or [],
            "levels": profile_obj.levels or [],
            "exams": profile_obj.exams or {},
            "achievements": list(profile_obj.achievements.values("category", "text")),
        }
        universities = scoring.score_universities(University.objects.all(), profile)
        grants = scoring.score_grants(Grant.objects.all(), profile)
        return Response({"universities": universities, "grants": grants})
