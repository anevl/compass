# Компас — backend (Django + DRF + SQLite + Pandas)

Дипломная работа: Булатова Анель — «Разработка веб-платформы для подбора
университетов и грантов на основе профиля студента».

## Стек
- Python, Django, Django REST Framework — API и бизнес-логика
- SQLite — база данных (`db.sqlite3`, создаётся автоматически)
- Pandas — обработка данных и расчёт Match Score (`core/scoring.py`)
- REST API / JSON — все эндпоинты ниже

## Установка и запуск (5 минут)

```bash
cd kompas_backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

python manage.py makemigrations core
python manage.py migrate

python manage.py seed_data      # загружает 54 университета и 16 грантов в SQLite

python manage.py createsuperuser   # необязательно, но полезно для админки

python manage.py runserver
```

Сервер поднимется на `http://localhost:8000`.
Админка (просмотр/редактирование БД без кода) — `http://localhost:8000/admin/`.

## Эндпоинты API

| Метод | URL | Описание | Авторизация |
|---|---|---|---|
| POST | `/api/register/` | `{username, password, email?}` → `{token, username}` | нет |
| POST | `/api/login/` | `{username, password}` → `{token}` | нет |
| GET | `/api/universities/` | список университетов (поддерживает `?country=`, `?level=`) | нет |
| GET | `/api/grants/` | список грантов | нет |
| GET/PATCH | `/api/profile/` | профиль текущего пользователя | Token |
| GET | `/api/match-scores/` | `{universities: [{id, score, parts}], grants: [...]}` — расчёт на pandas | Token |
| GET/POST | `/api/saved-items/` | избранные вузы/гранты | Token |
| PATCH/DELETE | `/api/saved-items/<id>/` | чек-лист / статус эссе / удаление | Token |

Авторизация — заголовок `Authorization: Token <token>`, полученный из `/register/` или `/login/`.

## Почему так устроено (для защиты)

- **Алгоритм совместимости** живёт в `core/scoring.py` и выполняется через
  **pandas** — весь набор университетов/грантов загружается как таблица
  (`pd.DataFrame`), и по каждой строке считаются компоненты соответствия
  (GPA, язык, бюджет, специальность, страна, уровень, достижения), которые
  раньше считались на клиенте в JS.
- **SQLite** — вузы и гранты больше не хранятся в коде фронтенда, а лежат в
  таблицах `core_university` и `core_grant`; их можно смотреть и редактировать
  через `/admin/` без единой правки кода.
- **Регистрация** — обычная Django-модель `User` + токен DRF; при регистрации
  автоматически создаётся связанный `StudentProfile`.
