from django.urls import include, path
from rest_framework.authtoken.views import obtain_auth_token
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("universities", views.UniversityViewSet, basename="university")
router.register("grants", views.GrantViewSet, basename="grant")
router.register("saved-items", views.SavedItemViewSet, basename="saved-item")

urlpatterns = [
    path("", include(router.urls)),
    path("register/", views.RegisterView.as_view(), name="register"),
    path("login/", obtain_auth_token, name="login"),
    path("profile/", views.ProfileView.as_view(), name="profile"),
    path("match-scores/", views.MatchScoresView.as_view(), name="match-scores"),
]
