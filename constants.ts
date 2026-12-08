import type { Achievement, ExamDef, Grant, ItemType, ScoredItem, University } from "./types";

export const SPECIALTIES = [
  "Информационные технологии", "Искусственный интеллект и Data Science",
  "Бизнес и менеджмент", "Инженерия", "Медицина", "Экономика и финансы",
  "Гуманитарные науки", "Естественные науки", "Право",
  "Архитектура и дизайн", "Творческие индустрии",
];

export const LEVELS = ["Бакалавриат", "Магистратура", "PhD"];

export const COUNTRIES = [
  "Казахстан", "США", "Канада", "Германия", "Нидерланды", "Франция",
  "Южная Корея", "Турция", "Великобритания", "Сингапур", "Китай",
  "Венгрия", "Швейцария", "Япония", "Италия", "Испания", "Австралия",
  "ОАЭ", "Гонконг", "Швеция", "ЮАР",
];

export const ACHIEVEMENT_CATEGORIES: { id: string; label: string }[] = [
  { id: "academic", label: "Академические / Олимпиады" },
  { id: "sport", label: "Спортивные" },
  { id: "creative", label: "Творческие" },
  { id: "volunteer", label: "Волонтёрство" },
  { id: "leadership", label: "Лидерство и работа" },
];

export const EXAM_GROUP_LABELS: Record<string, string> = {
  english: "Английский язык",
  academic: "Академические тесты (для США)",
  national: "Национальный экзамен",
  local: "Экзамены по другим языкам",
};

export const EXAM_DEFS: ExamDef[] = [
  { id: "ielts", label: "IELTS", group: "english", min: 4, max: 9, step: 0.5 },
  { id: "toefl", label: "TOEFL iBT", group: "english", min: 30, max: 120, step: 1 },
  { id: "cambridge", label: "Cambridge English", group: "english", min: 140, max: 230, step: 1 },
  { id: "sat", label: "SAT", group: "academic", min: 800, max: 1600, step: 10 },
  { id: "act", label: "ACT", group: "academic", min: 11, max: 36, step: 1 },
  { id: "ent", label: "ЕНТ", group: "national", min: 0, max: 140, step: 1, hint: "для поступления в вузы Казахстана" },
  { id: "hsk", label: "HSK", group: "local", min: 1, max: 6, step: 1, unit: "уровень", hint: "китайский" },
  { id: "topik", label: "TOPIK", group: "local", min: 1, max: 6, step: 1, unit: "уровень", hint: "корейский" },
  { id: "testdaf", label: "TestDaF", group: "local", min: 3, max: 5, step: 1, unit: "уровень", hint: "немецкий" },
  { id: "delf", label: "DELF / DALF", group: "local", min: 1, max: 6, step: 1, unit: "уровень", hint: "французский, A1=1…C2=6" },
  { id: "dele", label: "DELE", group: "local", min: 1, max: 6, step: 1, unit: "уровень", hint: "испанский" },
];

export function defaultExams(): Record<string, number | null> {
  const o: Record<string, number | null> = {};
  EXAM_DEFS.forEach(e => { o[e.id] = null; });
  return o;
}

export function cambridgeLevel(s: number): string {
  if (s >= 200) return "C2 Proficiency";
  if (s >= 180) return "C1 Advanced";
  if (s >= 160) return "B2 First";
  return "B1 Preliminary";
}

/* -------- стоимость проживания (грубая оценка) -------- */

export const LIVING_COST: Record<string, number> = {
  "Казахстан": 3000, "США": 18000, "Канада": 15000, "Германия": 11000, "Нидерланды": 13000,
  "Франция": 12000, "Южная Корея": 9000, "Турция": 5000, "Великобритания": 15000, "Сингапур": 14000,
  "Китай": 6000, "Венгрия": 7000, "Швейцария": 20000, "Япония": 12000, "Италия": 10000, "Испания": 9000,
  "Австралия": 16000, "ОАЭ": 12000, "Гонконг": 14000, "Швеция": 13000, "ЮАР": 6000,
};
export const FLIGHT_ESTIMATE = 900;
export const VISA_INSURANCE_ESTIMATE = 1200;
export const DATA_VERIFIED = "сентябрь 2026";

export const UNI_CHECKLIST = [
  "Мотивационное письмо", "Транскрипт с переводом", "Языковой сертификат",
  "Рекомендательные письма (2-3)", "Копия паспорта", "Оплата вступительного взноса",
];
export const GRANT_CHECKLIST = [
  "Эссе / мотивационное письмо", "CV / резюме", "Рекомендательные письма (2-3)",
  "Языковой сертификат", "Копия паспорта", "Подтверждение зачисления (если требуется)",
];
export const ESSAY_STATUSES = ["not_started", "draft", "done"] as const;
export const ESSAY_STATUS_LABELS: Record<string, string> = {
  not_started: "Не начато", draft: "Черновик", done: "Готово",
};

export function checklistFor(type: ItemType): string[] {
  return type === "university" ? UNI_CHECKLIST : GRANT_CHECKLIST;
}
export function checklistProgress(type: ItemType, checked: Record<string, boolean>) {
  const tasks = checklistFor(type);
  const done = tasks.filter((_, i) => checked[String(i)]).length;
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

/* -------- форматирование / отображение -------- */

export function daysUntil(dateStr: string): number {
  const now = new Date();
  const d = new Date(dateStr + "T00:00:00");
  return Math.ceil((d.getTime() - now.getTime()) / 86400000);
}
export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "long", year: "numeric" });
}
export function formatMoney(n: number): string {
  if (n === 0) return "Без платы за обучение*";
  return "$" + n.toLocaleString("ru-RU");
}
export function formatUSD(n: number): string {
  return "$" + Math.round(n).toLocaleString("ru-RU");
}
export function urgency(days: number): { label: string; color: string } {
  if (days < 0) return { label: "Дедлайн прошёл", color: "var(--ink3)" };
  if (days <= 30) return { label: "Срочно", color: "var(--red)" };
  if (days <= 90) return { label: "Скоро", color: "var(--coral)" };
  return { label: "Есть время", color: "var(--green)" };
}
export function tierInfo(score: number): { label: string; color: string } {
  if (score >= 88) return { label: "Отлично закрывает требования", color: "var(--rose-deep)" };
  if (score >= 72) return { label: "Хорошо соответствует требованиям", color: "var(--rose)" };
  if (score >= 55) return { label: "Частично соответствует", color: "var(--coral)" };
  if (score >= 35) return { label: "Есть заметные пробелы", color: "var(--mauve)" };
  return { label: "Требованиям пока не соответствует", color: "var(--ink3)" };
}
export function competitivenessInfo(level: string): { label: string; color: string } {
  if (level === "extreme") return { label: "Крайне высокий конкурс", color: "var(--red)" };
  if (level === "high") return { label: "Высокий конкурс", color: "var(--coral)" };
  return { label: "Умеренный конкурс", color: "var(--green)" };
}
export function wordFor(pct: number): string {
  if (pct >= 85) return "Отлично";
  if (pct >= 65) return "Хорошо";
  if (pct >= 40) return "Средне";
  return "Слабо";
}
export function toXY(lat: number, lng: number): [number, number] {
  const x = (lng + 180) / 360 * 1000;
  const y = (90 - lat) / 180 * 500;
  return [x, y];
}
export function estimateTotalCost(item: ScoredItem): number | null {
  if (item.type !== "university") return null;
  const uni = item as University & { type: "university" };
  const living = LIVING_COST[uni.country] ?? 10000;
  return uni.tuition + living + FLIGHT_ESTIMATE + VISA_INSURANCE_ESTIMATE;
}
export function admissionCategory(item: ScoredItem): "safety" | "match" | "reach" {
  if (item.type === "grant") {
    const g = item as Grant & { type: "grant"; score: number };
    if (g.competitiveness === "extreme" || g.score < 45) return "reach";
    if (g.competitiveness === "moderate" && g.score >= 70) return "safety";
    return "match";
  }
  const u = item as University & { type: "university"; score: number };
  const ar = u.acceptance_rate ?? 30;
  if (u.score < 50 || ar <= 15) return "reach";
  if (ar >= 45 && u.score >= 75) return "safety";
  return "match";
}
export function categoryInfo(cat: "safety" | "match" | "reach"): { label: string; color: string } {
  if (cat === "safety") return { label: "Запасной вариант", color: "var(--green)" };
  if (cat === "reach") return { label: "Амбициозный вариант", color: "var(--red)" };
  return { label: "Реалистичный вариант", color: "var(--mauve)" };
}
