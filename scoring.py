"""
Алгоритм оценки совместимости профиля студента с университетами и грантами.

Логика 1:1 повторяет исходный клиентский расчёт (см. App.jsx), но теперь
выполняется на backend через pandas, чтобы:
  1) не раскрывать веса алгоритма в публичном клиентском коде;
  2) пересчитывать сразу весь набор вузов/грантов как табличные данные,
     а не поэлементно в JS.
"""
import pandas as pd

TOEFL_TABLE = [(31, 4), (34, 4.5), (45, 5), (59, 5.5), (78, 6), (93, 6.5),
               (101, 7), (109, 7.5), (114, 8), (117, 8.5), (120, 9)]
CAMBRIDGE_TABLE = [(140, 4), (159, 4.5), (166, 5), (173, 5.5), (180, 6), (187, 6.5),
                   (193, 7), (200, 7.5), (210, 8), (220, 8.5), (230, 9)]
ACT_SAT_TABLE = [(11, 800), (15, 900), (18, 1000), (21, 1100), (24, 1200),
                  (27, 1300), (30, 1400), (33, 1490), (36, 1600)]


def _interpolate(table, x):
    if x <= table[0][0]:
        return table[0][1]
    if x >= table[-1][0]:
        return table[-1][1]
    for (x1, y1), (x2, y2) in zip(table, table[1:]):
        if x1 <= x <= x2:
            t = (x - x1) / (x2 - x1)
            return y1 + t * (y2 - y1)
    return table[-1][1]


def toefl_to_ielts(t):
    return _interpolate(TOEFL_TABLE, t)


def cambridge_to_ielts(c):
    return _interpolate(CAMBRIDGE_TABLE, c)


def act_to_sat(a):
    return _interpolate(ACT_SAT_TABLE, a)


def clamp01(x):
    return max(0.0, min(1.0, x))


def best_english(exams):
    vals = []
    if exams.get("ielts") is not None:
        vals.append(exams["ielts"])
    if exams.get("toefl") is not None:
        vals.append(toefl_to_ielts(exams["toefl"]))
    if exams.get("cambridge") is not None:
        vals.append(cambridge_to_ielts(exams["cambridge"]))
    return max(vals) if vals else None


def lang_component(min_ielts, min_hsk, exams):
    eng = best_english(exams)
    if eng is None:
        lang_c, missing = 0.0, True
    else:
        lang_c, missing = clamp01(eng / min_ielts), False
    if min_hsk:
        hsk = exams.get("hsk")
        hsk_c = clamp01(hsk / min_hsk) if hsk is not None else 0.0
        lang_c = hsk_c if eng is None else max(lang_c, hsk_c)
        missing = eng is None and hsk is None
    return lang_c, missing


def std_test_component(standardized_test, min_sat, min_ent, exams):
    if not standardized_test:
        return None
    if standardized_test == "SAT":
        sat = exams.get("sat")
        if sat is None and exams.get("act") is not None:
            sat = act_to_sat(exams["act"])
        if sat is None:
            return {"c": 0.35, "missing": True}
        return {"c": clamp01(sat / (min_sat or 1400)), "missing": False}
    if standardized_test == "ENT":
        ent = exams.get("ent")
        if ent is None:
            return {"c": 0.35, "missing": True}
        return {"c": clamp01(ent / (min_ent or 70)), "missing": False}
    return None


def achievement_bonus(achievements, per_item, cat_weight, cap):
    count = len(achievements)
    cats = len({a["category"] for a in achievements})
    return min(cap, count * per_item + cats * cat_weight)


def score_universities(queryset, profile):
    """
    profile: dict {gpa, budget, specialty, countries: [...], levels: [...],
                    exams: {...}, achievements: [{category, text}, ...]}
    Возвращает список [{id, score, parts: [...]}], отсортированный по score убыв.
    """
    rows = list(queryset.values(
        "id", "min_gpa", "min_ielts", "min_hsk", "min_sat", "min_ent",
        "standardized_test", "tuition", "specialties", "country", "levels"
    ))
    df = pd.DataFrame(rows)
    if df.empty:
        return []

    bonus = achievement_bonus(profile["achievements"], 1.2, 0.9, 9)
    results = []

    for row in df.to_dict("records"):
        gpa_c = clamp01(profile["gpa"] / row["min_gpa"])
        lang_c, lang_missing = lang_component(row["min_ielts"], row["min_hsk"], profile["exams"])
        budget_c = 1.0 if row["tuition"] == 0 or profile["budget"] >= row["tuition"] \
            else clamp01(profile["budget"] / row["tuition"])
        spec_c = 1.0 if profile["specialty"] in (row["specialties"] or []) else 0.3
        country_c = 0.6 if not profile["countries"] else (1.0 if row["country"] in profile["countries"] else 0.2)
        level_c = 1.0 if not profile["levels"] else (
            1.0 if set(row["levels"] or []) & set(profile["levels"]) else 0.4
        )
        std = std_test_component(row["standardized_test"], row["min_sat"], row["min_ent"], profile["exams"])

        if std:
            w = dict(gpa=22, lang=19, std=8, budget=14, spec=12, country=7, level=6)
        else:
            w = dict(gpa=24, lang=21, std=0, budget=15, spec=13, country=8, level=7)

        raw = (gpa_c * w["gpa"] + lang_c * w["lang"] + (std["c"] * w["std"] if std else 0)
               + budget_c * w["budget"] + spec_c * w["spec"]
               + country_c * w["country"] + level_c * w["level"])
        total = int(max(0, min(100, round(raw + bonus))))

        parts = [
            {"label": "Успеваемость (GPA)", "pct": round(gpa_c * 100)},
            {"label": "Языковой экзамен" + (" (не указан)" if lang_missing else ""),
             "pct": round(lang_c * 100), "warn": lang_missing},
        ]
        if std:
            std_label = "SAT / ACT" if row["standardized_test"] == "SAT" else "ЕНТ"
            parts.append({"label": std_label + (" (не указан)" if std["missing"] else ""),
                           "pct": round(std["c"] * 100), "warn": std["missing"]})
        parts += [
            {"label": "Бюджет", "pct": round(budget_c * 100)},
            {"label": "Специальность", "pct": round(spec_c * 100)},
            {"label": "Страна", "pct": round(country_c * 100)},
            {"label": "Уровень программы", "pct": round(level_c * 100)},
            {"label": "Достижения", "pct": round(clamp01(bonus / 9) * 100)},
        ]
        results.append({"id": row["id"], "score": total, "parts": parts})

    results.sort(key=lambda r: r["score"], reverse=True)
    return results


def score_grants(queryset, profile):
    rows = list(queryset.values(
        "id", "min_gpa", "min_ielts", "min_hsk", "country", "specialties", "levels", "competitiveness"
    ))
    df = pd.DataFrame(rows)
    if df.empty:
        return []

    bonus = achievement_bonus(profile["achievements"], 2.2, 1.8, 14)
    results = []

    for row in df.to_dict("records"):
        gpa_c = clamp01(profile["gpa"] / row["min_gpa"])
        lang_c, lang_missing = lang_component(row["min_ielts"], row["min_hsk"], profile["exams"])
        country_c = 0.6 if not profile["countries"] else (1.0 if row["country"] in profile["countries"] else 0.2)
        specialties = row["specialties"] or []
        spec_c = 0.8 if not specialties else (1.0 if profile["specialty"] in specialties else 0.3)
        level_c = 1.0 if not profile["levels"] else (
            1.0 if set(row["levels"] or []) & set(profile["levels"]) else 0.4
        )
        raw = gpa_c * 27 + lang_c * 23 + country_c * 14 + spec_c * 10 + level_c * 8
        total = int(max(0, min(100, round(raw + bonus))))

        parts = [
            {"label": "Успеваемость (GPA)", "pct": round(gpa_c * 100)},
            {"label": "Языковой экзамен" + (" (не указан)" if lang_missing else ""),
             "pct": round(lang_c * 100), "warn": lang_missing},
            {"label": "Страна", "pct": round(country_c * 100)},
            {"label": "Профиль/специальность", "pct": round(spec_c * 100)},
            {"label": "Уровень программы", "pct": round(level_c * 100)},
            {"label": "Достижения", "pct": round(clamp01(bonus / 14) * 100)},
        ]
        results.append({"id": row["id"], "score": total, "parts": parts})

    results.sort(key=lambda r: r["score"], reverse=True)
    return results
