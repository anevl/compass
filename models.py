from django.contrib.auth.models import User
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver


class University(models.Model):
    name = models.CharField(max_length=200)
    country = models.CharField(max_length=100)
    city = models.CharField(max_length=100, blank=True)
    lat = models.FloatField()
    lng = models.FloatField()
    specialties = models.JSONField(default=list)
    levels = models.JSONField(default=list)
    min_gpa = models.FloatField()
    min_ielts = models.FloatField()
    min_hsk = models.IntegerField(null=True, blank=True)
    min_sat = models.IntegerField(null=True, blank=True)
    min_ent = models.IntegerField(null=True, blank=True)
    standardized_test = models.CharField(max_length=10, blank=True)  # "SAT" | "ENT" | ""
    tuition = models.IntegerField(help_text="Плата за обучение в год, $. 0 = обучение бесплатное")
    ranking = models.CharField(max_length=200, blank=True)
    deadline = models.DateField()
    language = models.CharField(max_length=200, blank=True)
    acceptance_rate = models.FloatField(null=True, blank=True)
    intl_students = models.FloatField(null=True, blank=True)
    housing = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Grant(models.Model):
    COMPETITIVENESS_CHOICES = [
        ("moderate", "Умеренный конкурс"),
        ("high", "Высокий конкурс"),
        ("extreme", "Крайне высокий конкурс"),
    ]

    name = models.CharField(max_length=200)
    country = models.CharField(max_length=100)
    org = models.CharField(max_length=200, blank=True)
    levels = models.JSONField(default=list)
    coverage = models.CharField(max_length=300, blank=True)
    competitiveness = models.CharField(max_length=10, choices=COMPETITIVENESS_CHOICES, default="moderate")
    min_gpa = models.FloatField()
    min_ielts = models.FloatField()
    min_hsk = models.IntegerField(null=True, blank=True)
    specialties = models.JSONField(default=list)
    deadline = models.DateField()
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class StudentProfile(models.Model):
    """Профиль абитуриента — по одному на зарегистрированного пользователя."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    name = models.CharField(max_length=100, blank=True)
    gpa = models.FloatField(default=3.0)
    budget = models.IntegerField(default=10000, help_text="Бюджет на обучение в год, $")
    specialty = models.CharField(max_length=100, blank=True)
    countries = models.JSONField(default=list)
    levels = models.JSONField(default=list)
    # Экзамены хранятся единым JSON-объектом: {"ielts": 6.5, "toefl": null, "ent": 95, ...}
    # null / отсутствие ключа = экзамен не сдавался и не учитывается в расчёте
    exams = models.JSONField(default=dict)

    def __str__(self):
        return f"Профиль {self.user.username}"


class Achievement(models.Model):
    CATEGORY_CHOICES = [
        ("academic", "Академические / Олимпиады"),
        ("sport", "Спортивные"),
        ("creative", "Творческие"),
        ("volunteer", "Волонтёрство"),
        ("leadership", "Лидерство и работа"),
    ]
    profile = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="achievements")
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    text = models.CharField(max_length=300)

    def __str__(self):
        return self.text


class SavedItem(models.Model):
    """Сохранённый (избранный) университет или грант конкретного профиля,
    вместе с чек-листом документов и статусом эссе."""
    ITEM_TYPE_CHOICES = [("university", "Университет"), ("grant", "Грант")]
    ESSAY_STATUS_CHOICES = [
        ("not_started", "Не начато"),
        ("draft", "Черновик"),
        ("done", "Готово"),
    ]

    profile = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="saved_items")
    item_type = models.CharField(max_length=10, choices=ITEM_TYPE_CHOICES)
    item_id = models.PositiveIntegerField(help_text="ID университета или гранта, в зависимости от item_type")
    checklist = models.JSONField(default=dict, help_text='{"0": true, "1": false, ...} — индекс задачи из шаблона чек-листа')
    essay_status = models.CharField(max_length=15, choices=ESSAY_STATUS_CHOICES, default="not_started")
    essay_draft = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("profile", "item_type", "item_id")
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.profile.user.username} · {self.item_type} #{self.item_id}"


@receiver(post_save, sender=User)
def create_profile_for_new_user(sender, instance, created, **kwargs):
    """Гарантирует, что у ЛЮБОГО пользователя есть StudentProfile — не только
    у тех, кто зарегистрировался через /api/register/, но и у superuser'ов,
    созданных через createsuperuser или добавленных вручную в /admin/."""
    if created:
        StudentProfile.objects.get_or_create(user=instance)
