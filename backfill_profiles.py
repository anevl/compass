"""
python manage.py backfill_profiles

Создаёт StudentProfile для всех существующих пользователей, у которых его
ещё нет — например, для superuser'а, созданного до того, как появился
сигнал автоматического создания профиля (core/models.py).
"""
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from core.models import StudentProfile


class Command(BaseCommand):
    help = "Создаёт StudentProfile для пользователей, у которых его нет"

    def handle(self, *args, **options):
        created = 0
        for user in User.objects.all():
            _, was_created = StudentProfile.objects.get_or_create(user=user)
            if was_created:
                created += 1
        self.stdout.write(self.style.SUCCESS(f"Готово. Создано новых профилей: {created}."))
