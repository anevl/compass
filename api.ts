import type {
  Achievement,
  Grant,
  MatchScoresResponse,
  Profile,
  SavedItem,
  University,
} from "./types";

// Адрес Django-бэкенда. Для локальной разработки — runserver на 8000.
export const API_BASE = "http://localhost:8000/api";

const TOKEN_KEY = "kompas_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Token ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Ошибка запроса (${res.status})`;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      /* тело ответа не JSON — используем текст по умолчанию */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/* -------- аутентификация -------- */

export async function register(username: string, password: string, email = "") {
  const data = await request<{ token: string; username: string }>("/register/", {
    method: "POST",
    body: JSON.stringify({ username, password, email }),
  });
  setToken(data.token);
  return data;
}

export async function login(username: string, password: string) {
  const data = await request<{ token: string }>("/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  setToken(data.token);
  return data;
}

export function logout() {
  clearToken();
}

/* -------- профиль -------- */

export function fetchProfile() {
  return request<Profile & { id: number }>("/profile/");
}

export function updateProfile(profile: Partial<Profile>) {
  return request<Profile & { id: number }>("/profile/", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

/* -------- справочники -------- */

export function fetchUniversities() {
  return request<University[]>("/universities/");
}

export function fetchGrants() {
  return request<Grant[]>("/grants/");
}

/* -------- расчёт соответствия (pandas на backend) -------- */

export function fetchMatchScores() {
  return request<MatchScoresResponse>("/match-scores/");
}

/* -------- сохранённые варианты, чек-лист, эссе -------- */

export function fetchSavedItems() {
  return request<SavedItem[]>("/saved-items/");
}

export function createSavedItem(itemType: "university" | "grant", itemId: number) {
  return request<SavedItem>("/saved-items/", {
    method: "POST",
    body: JSON.stringify({ item_type: itemType, item_id: itemId, checklist: {}, essay_status: "not_started", essay_draft: "" }),
  });
}

export function deleteSavedItem(id: number) {
  return request<void>(`/saved-items/${id}/`, { method: "DELETE" });
}

export function patchSavedItem(id: number, data: Partial<SavedItem>) {
  return request<SavedItem>(`/saved-items/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}
