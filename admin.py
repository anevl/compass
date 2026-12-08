from django.contrib import admin

from .models import Achievement, Grant, SavedItem, StudentProfile, University


@admin.register(University)
class UniversityAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "city", "tuition", "min_gpa", "min_ielts", "deadline"]
    list_filter = ["country"]
    search_fields = ["name", "country", "city"]


@admin.register(Grant)
class GrantAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "org", "competitiveness", "deadline"]
    list_filter = ["country", "competitiveness"]
    search_fields = ["name", "country", "org"]


class AchievementInline(admin.TabularInline):
    model = Achievement
    extra = 0


class SavedItemInline(admin.TabularInline):
    model = SavedItem
    extra = 0


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "name", "gpa", "specialty", "budget"]
    inlines = [AchievementInline, SavedItemInline]
