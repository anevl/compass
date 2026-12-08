import React, { useEffect, useMemo, useState } from "react";
import {
  GraduationCap, Compass, Award, BookOpen, Bookmark, Calendar, Filter,
  X, Plus, TrendingUp, MapPin, DollarSign, Languages, Star, Check,
  ChevronRight, SlidersHorizontal, User, Layers, ArrowUpDown,
  Trophy, HeartHandshake, Sparkles, Globe, Percent, Users, Home,
  Map as MapIcon, Info, Printer, LogOut,
} from "lucide-react";

import * as api from "./api";
import {
  SPECIALTIES, LEVELS, COUNTRIES, ACHIEVEMENT_CATEGORIES,
  EXAM_DEFS, EXAM_GROUP_LABELS, defaultExams, cambridgeLevel,
  DATA_VERIFIED, UNI_CHECKLIST, GRANT_CHECKLIST, ESSAY_STATUSES, ESSAY_STATUS_LABELS,
  checklistFor, checklistProgress,
  daysUntil, formatDate, formatMoney, formatUSD, urgency, tierInfo,
  competitivenessInfo, wordFor, toXY, estimateTotalCost, admissionCategory, categoryInfo,
} from "./constants";
import type {
  Achievement, ExamDef, Grant, ItemType, MatchScoresResponse, Profile,
  SavedItem, ScoredItem, ScorePart, University,
} from "./types";

/* ============================= МЕЛКИЕ КОМПОНЕНТЫ ============================= */

function MatchBadge({ score, size = 78 }: { score: number; size?: number }) {
  const { label, color } = tierInfo(score);
  const r = size / 2 - 5, c = size / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - score / 100);
  return (
    <div className="match-badge">
      <div className="ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line)" strokeWidth={3} />
          <circle
            cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={4}
            strokeDasharray={circumference} strokeDashoffset={offset}
            strokeLinecap="round" transform={`rotate(-90 ${c} ${c})`}
          />
        </svg>
        <div className="ring-num" style={{ color }}>{score}</div>
      </div>
      <div className="ring-label" style={{ color }}>{label}</div>
      <div className="ring-sub">не прогноз поступления</div>
    </div>
  );
}

function BreakdownBar({ label, pct, warn }: ScorePart) {
  return (
    <div className="bd-row">
      <div className="bd-label" style={warn ? { color: "var(--coral)" } : undefined}>{label}</div>
      <div className="bd-track"><div className="bd-fill" style={{ width: pct + "%" }} /></div>
      <div className="bd-word">{wordFor(pct)}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={"chip" + (active ? " chip-active" : "")} onClick={onClick}>
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

function ExamField({ def, value, onChange }: { def: ExamDef; value: number | null; onChange: (v: number | null) => void }) {
  const taken = value != null;
  function toggle() {
    if (taken) onChange(null);
    else onChange(def.min + Math.round(((def.max - def.min) / 2) / def.step) * def.step);
  }
  return (
    <div className="exam-field">
      <div className="exam-head">
        <button type="button" className={"chip chip-sm" + (taken ? " chip-active" : "")} onClick={toggle}>
          {taken ? <Check size={12} /> : <Plus size={12} />} {def.label}
        </button>
        {def.hint && <span className="exam-hint">{def.hint}</span>}
      </div>
      {taken && (
        <div className="range-row">
          <input type="range" min={def.min} max={def.max} step={def.step} value={value as number}
            onChange={e => onChange(parseFloat(e.target.value))} />
          <span className="range-val">
            {value}{def.unit ? " " + def.unit : ""}{def.id === "cambridge" ? " · " + cambridgeLevel(value as number) : ""}
          </span>
        </div>
      )}
    </div>
  );
}

function ChecklistPanel({ itemType, checked, onToggle }: {
  itemType: ItemType; checked: Record<string, boolean>; onToggle: (i: number) => void;
}) {
  const tasks = checklistFor(itemType);
  const { done, total, pct } = checklistProgress(itemType, checked);
  return (
    <div className="prep-block">
      <div className="prep-block-head">
        <span>Документы</span>
        <span className="prep-progress">{done}/{total}</span>
      </div>
      <div className="bd-track" style={{ marginBottom: 10 }}><div className="bd-fill" style={{ width: pct + "%" }} /></div>
      <div className="task-list">
        {tasks.map((t, i) => (
          <label className="task-item" key={i}>
            <input type="checkbox" checked={!!checked[String(i)]} onChange={() => onToggle(i)} />
            <span className={checked[String(i)] ? "task-done" : ""}>{t}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function EssayTracker({ status, draft, onStatusChange, onDraftChange }: {
  status: string; draft: string; onStatusChange: (v: string) => void; onDraftChange: (v: string) => void;
}) {
  return (
    <div className="prep-block">
      <div className="prep-block-head"><span>Эссе / мотивационное письмо</span></div>
      <div className="field" style={{ marginBottom: 10 }}>
        <select value={status} onChange={e => onStatusChange(e.target.value)}>
          {ESSAY_STATUSES.map(s => <option key={s} value={s}>{ESSAY_STATUS_LABELS[s]}</option>)}
        </select>
      </div>
      <textarea className="essay-box" placeholder="Черновик или заметки по эссе…" value={draft}
        onChange={e => onDraftChange(e.target.value)} rows={3} />
    </div>
  );
}

/* ============================= ЭКРАН ВХОДА / РЕГИСТРАЦИИ ============================= */

function AuthScreen({ onAuthed }: { onAuthed: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") await api.login(username, password);
      else await api.register(username, password);
      onAuthed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить запрос");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="brand" style={{ marginBottom: 22 }}>
          <div className="brand-mark"><Compass size={17} color="#FBE7EF" /></div>
          <div>
            <div className="brand-text" style={{ color: "var(--ink)" }}>Компас</div>
            <div className="brand-sub" style={{ color: "var(--ink3)" }}>подбор вузов и грантов</div>
          </div>
        </div>
        <h1 className="auth-title">{mode === "login" ? "Вход" : "Регистрация"}</h1>
        <form onSubmit={submit}>
          <Field label="Имя пользователя">
            <input value={username} onChange={e => setUsername(e.target.value)} required autoFocus />
          </Field>
          <div style={{ height: 12 }} />
          <Field label="Пароль">
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
          </Field>
          {error && <div className="auth-error">{error}</div>}
          <button className="btn" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center", marginTop: 16 }}>
            {busy ? "Подождите…" : mode === "login" ? "Войти" : "Создать аккаунт"}
          </button>
        </form>
        <button className="auth-switch" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
        </button>
      </div>
    </div>
  );
}

/* ============================= ПРИЛОЖЕНИЕ ============================= */

const NAV = [
  { id: "profile", label: "Профиль", icon: User },
  { id: "match", label: "Подбор", icon: Compass },
  { id: "map", label: "Карта мира", icon: MapIcon },
  { id: "compare", label: "Сравнение", icon: Layers },
  { id: "deadlines", label: "Дедлайны", icon: Calendar },
] as const;

export default function App() {
  const [authed, setAuthed] = useState<boolean>(!!api.getToken());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<string>("profile");
  const [profile, setProfile] = useState<Profile>({
    name: "", gpa: 3.4, budget: 15000, specialty: SPECIALTIES[0],
    countries: [], levels: [], achievements: [], exams: defaultExams(),
  });
  const [universities, setUniversities] = useState<University[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [scores, setScores] = useState<MatchScoresResponse>({ universities: [], grants: [] });
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);

  const [newAchievement, setNewAchievement] = useState("");
  const [newAchCategory, setNewAchCategory] = useState("academic");
  const [filterType, setFilterType] = useState("all");
  const [filterCountry, setFilterCountry] = useState("Все страны");
  const [filterLevel, setFilterLevel] = useState("Все уровни");
  const [minScore, setMinScore] = useState(0);
  const [sortBy, setSortBy] = useState("score");
  const [openId, setOpenId] = useState<string | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<number | null>(null);

  /* -------- загрузка данных после авторизации -------- */
  async function loadAll() {
    setLoading(true);
    setLoadError(null);
    try {
      const [p, unis, grs, sc, saved] = await Promise.all([
        api.fetchProfile(), api.fetchUniversities(), api.fetchGrants(),
        api.fetchMatchScores(), api.fetchSavedItems(),
      ]);
      setProfile({ ...p, exams: { ...defaultExams(), ...(p.exams || {}) }, achievements: p.achievements || [] });
      setUniversities(unis);
      setGrants(grs);
      setScores(sc);
      setSavedItems(saved);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Не удалось загрузить данные");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { if (authed) loadAll(); }, [authed]);

  async function refreshScores() {
    try { setScores(await api.fetchMatchScores()); } catch { /* оставляем прежние значения при сбое сети */ }
  }

  /* -------- сохранение профиля (с дебаунсом) на backend -------- */
  useEffect(() => {
    if (!authed || loading) return;
    const t = setTimeout(() => {
      api.updateProfile(profile).then(refreshScores).catch(() => { /* сохранится при следующей правке */ });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const scoreMap = useMemo(() => {
    const m = new Map<string, { score: number; parts: ScorePart[] }>();
    scores.universities.forEach(s => m.set("university:" + s.id, s));
    scores.grants.forEach(s => m.set("grant:" + s.id, s));
    return m;
  }, [scores]);

  const allItems: ScoredItem[] = useMemo(() => {
    const unis: ScoredItem[] = universities.map(u => {
      const s = scoreMap.get("university:" + u.id) || { score: 0, parts: [] };
      return { ...u, type: "university", score: s.score, parts: s.parts };
    });
    const grs: ScoredItem[] = grants.map(g => {
      const s = scoreMap.get("grant:" + g.id) || { score: 0, parts: [] };
      return { ...g, type: "grant", score: s.score, parts: s.parts };
    });
    return [...unis, ...grs];
  }, [universities, grants, scoreMap]);

  const results = useMemo(() => {
    let all = [...allItems];
    if (filterType !== "all") all = all.filter(x => x.type === filterType);
    if (filterCountry !== "Все страны") all = all.filter(x => x.country === filterCountry);
    if (filterLevel !== "Все уровни") all = all.filter(x => x.levels.includes(filterLevel));
    all = all.filter(x => x.score >= minScore);
    if (sortBy === "score") all.sort((a, b) => b.score - a.score);
    if (sortBy === "deadline") all.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    if (sortBy === "name") all.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    return all;
  }, [allItems, filterType, filterCountry, filterLevel, minScore, sortBy]);

  const savedKeySet = useMemo(() => new Set(savedItems.map(s => s.item_type + ":" + s.item_id)), [savedItems]);
  const savedScoredItems: ScoredItem[] = allItems.filter(it => savedKeySet.has(it.type + ":" + it.id));
  const selectedUni = universities.find(u => u.id === selectedMapId);

  const completeness = useMemo(() => {
    let filled = 0;
    const total = 5;
    if (profile.name.trim()) filled++;
    if (profile.countries.length) filled++;
    if (profile.achievements.length) filled++;
    if (profile.gpa > 0) filled++;
    if (Object.values(profile.exams).some(v => v != null)) filled++;
    return Math.round((filled / total) * 100);
  }, [profile]);

  function savedItemFor(type: ItemType, id: number): SavedItem | undefined {
    return savedItems.find(s => s.item_type === type && s.item_id === id);
  }

  async function toggleSave(type: ItemType, id: number) {
    const existing = savedItemFor(type, id);
    if (existing) {
      setSavedItems(prev => prev.filter(s => s.id !== existing.id));
      try { await api.deleteSavedItem(existing.id); } catch { loadAll(); }
    } else {
      try {
        const created = await api.createSavedItem(type, id);
        setSavedItems(prev => [...prev, created]);
      } catch { /* если сохранение не удалось — просто не отмечаем как сохранённое */ }
    }
  }

  async function toggleChecklistItem(type: ItemType, id: number, taskIndex: number) {
    const item = savedItemFor(type, id);
    if (!item) return;
    const nextChecklist = { ...item.checklist, [String(taskIndex)]: !item.checklist[String(taskIndex)] };
    setSavedItems(prev => prev.map(s => (s.id === item.id ? { ...s, checklist: nextChecklist } : s)));
    try { await api.patchSavedItem(item.id, { checklist: nextChecklist }); } catch { /* локальное состояние уже обновлено, повторим при следующей синхронизации */ }
  }

  async function setEssayField(type: ItemType, id: number, field: "essay_status" | "essay_draft", value: string) {
    const item = savedItemFor(type, id);
    if (!item) return;
    setSavedItems(prev => prev.map(s => (s.id === item.id ? { ...s, [field]: value } : s)));
    try { await api.patchSavedItem(item.id, { [field]: value }); } catch { /* сохранится при следующей правке */ }
  }

  function toggleCountry(c: string) {
    setProfile(p => ({ ...p, countries: p.countries.includes(c) ? p.countries.filter(x => x !== c) : [...p.countries, c] }));
  }
  function toggleLevel(l: string) {
    setProfile(p => ({ ...p, levels: p.levels.includes(l) ? p.levels.filter(x => x !== l) : [...p.levels, l] }));
  }
  function setExam(id: string, value: number | null) {
    setProfile(p => ({ ...p, exams: { ...p.exams, [id]: value } }));
  }
  function addAchievement() {
    const v = newAchievement.trim();
    if (!v) return;
    setProfile(p => ({ ...p, achievements: [...p.achievements, { category: newAchCategory, text: v }] }));
    setNewAchievement("");
  }
  function removeAchievement(index: number) {
    setProfile(p => ({ ...p, achievements: p.achievements.filter((_, i) => i !== index) }));
  }
  function handlePrint() { window.print(); }
  function handleLogout() { api.logout(); setAuthed(false); }

  const achGroups = ACHIEVEMENT_CATEGORIES
    .map(cat => ({ ...cat, items: profile.achievements.map((a, i) => ({ ...a, index: i })).filter(a => a.category === cat.id) }))
    .filter(g => g.items.length > 0);

  if (!authed) {
    return (
      <>
        <GlobalStyles />
        <AuthScreen onAuthed={() => setAuthed(true)} />
      </>
    );
  }

  return (
    <div className="app">
      <GlobalStyles />

      <nav className="rail">
        <div className="brand">
          <div className="brand-mark"><Compass size={17} color="#FBE7EF" /></div>
          <div>
            <div className="brand-text">Компас</div>
            <div className="brand-sub">подбор вузов и грантов</div>
          </div>
        </div>
        <div className="brand-author">Автор проекта — Anel Bulatova</div>
        <div className="rail-nav">
          {NAV.map(n => (
            <button key={n.id} className={"rail-btn" + (tab === n.id ? " rail-btn-active" : "")} onClick={() => setTab(n.id)}>
              <n.icon size={16} />
              {n.label}
              {n.id === "compare" && savedItems.length > 0 && (
                <span style={{ marginLeft: "auto", fontSize: 11, opacity: 0.85 }}>{savedItems.length}</span>
              )}
            </button>
          ))}
        </div>
        <div className="rail-foot">
          <div className="rail-foot-label">Заполненность профиля — {completeness}%</div>
          <div className="meter"><div className="meter-fill" style={{ width: completeness + "%" }} /></div>
          <button className="rail-logout" onClick={handleLogout}><LogOut size={13} /> Выйти</button>
        </div>
      </nav>

      <main className="content">
        {loading && <div className="empty">Загрузка данных с сервера…</div>}
        {loadError && <div className="empty" style={{ color: "var(--red)" }}>{loadError} — проверьте, что backend запущен на {api.API_BASE}</div>}

        {!loading && !loadError && tab === "profile" && (
          <ProfileTab
            profile={profile} setProfile={setProfile}
            newAchievement={newAchievement} setNewAchievement={setNewAchievement}
            newAchCategory={newAchCategory} setNewAchCategory={setNewAchCategory}
            addAchievement={addAchievement} removeAchievement={removeAchievement}
            achGroups={achGroups} toggleCountry={toggleCountry} toggleLevel={toggleLevel} setExam={setExam}
          />
        )}

        {!loading && !loadError && tab === "match" && (
          <MatchTab
            results={results} filterType={filterType} setFilterType={setFilterType}
            filterCountry={filterCountry} setFilterCountry={setFilterCountry}
            filterLevel={filterLevel} setFilterLevel={setFilterLevel}
            sortBy={sortBy} setSortBy={setSortBy} minScore={minScore} setMinScore={setMinScore}
            openId={openId} setOpenId={setOpenId} savedKeySet={savedKeySet} toggleSave={toggleSave}
            savedItemFor={savedItemFor} toggleChecklistItem={toggleChecklistItem} setEssayField={setEssayField}
          />
        )}

        {!loading && !loadError && tab === "map" && (
          <MapTab universities={universities} scoreMap={scoreMap} selectedUni={selectedUni}
            selectedMapId={selectedMapId} setSelectedMapId={setSelectedMapId}
            setFilterCountry={setFilterCountry} setFilterType={setFilterType} setTab={setTab} />
        )}

        {!loading && !loadError && tab === "compare" && (
          <CompareTab savedItems={savedScoredItems} toggleSave={toggleSave} handlePrint={handlePrint}
            savedItemFor={savedItemFor} toggleChecklistItem={toggleChecklistItem} setEssayField={setEssayField} />
        )}

        {!loading && !loadError && tab === "deadlines" && (
          <DeadlinesTab savedItems={savedScoredItems} />
        )}

        <div className="footer-credit">Компас — платформа подбора университетов и грантов · данные проверены: {DATA_VERIFIED} · автор Anel Bulatova · 2026</div>
      </main>
    </div>
  );
}

/* ============================= ВКЛАДКА: ПРОФИЛЬ ============================= */

function ProfileTab(props: {
  profile: Profile; setProfile: React.Dispatch<React.SetStateAction<Profile>>;
  newAchievement: string; setNewAchievement: (v: string) => void;
  newAchCategory: string; setNewAchCategory: (v: string) => void;
  addAchievement: () => void; removeAchievement: (i: number) => void;
  achGroups: { id: string; label: string; items: (Achievement & { index: number })[] }[];
  toggleCountry: (c: string) => void; toggleLevel: (l: string) => void; setExam: (id: string, v: number | null) => void;
}) {
  const { profile, setProfile } = props;
  return (
    <>
      <div className="view-head">
        <div className="eyebrow">Шаг 1</div>
        <h1>Профиль абитуриента</h1>
        <p>Заполните успеваемость, экзамены, достижения и предпочтения — на основе этих данных
          backend рассчитывает процент соответствия для каждого университета и гранта на вкладке «Подбор».
          Профиль сохраняется на сервере под вашим аккаунтом.</p>
      </div>

      <div className="panel">
        <h2>Основное</h2>
        <div className="grid-2">
          <Field label="Имя">
            <input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} placeholder="Например, Анель" />
          </Field>
          <Field label="Желаемая специальность">
            <select value={profile.specialty} onChange={e => setProfile(p => ({ ...p, specialty: e.target.value }))}>
              {SPECIALTIES.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>
      </div>

      <div className="panel">
        <h2>Успеваемость и экзамены<small>GPA указывается всегда. Экзамены отмечайте только те, что реально сдавали.</small></h2>
        <div style={{ marginBottom: 22, maxWidth: 360 }}>
          <Field label={"GPA, из 4.0 — сейчас " + profile.gpa.toFixed(1)}>
            <div className="range-row">
              <input type="range" min={2} max={4} step={0.1} value={profile.gpa}
                onChange={e => setProfile(p => ({ ...p, gpa: parseFloat(e.target.value) }))} />
              <span className="range-val">{profile.gpa.toFixed(1)}</span>
            </div>
          </Field>
        </div>
        {(["english", "academic", "national", "local"] as const).map(grp => (
          <div className="exam-group" key={grp}>
            <div className="exam-group-title">{EXAM_GROUP_LABELS[grp]}</div>
            <div className="exam-grid">
              {EXAM_DEFS.filter(d => d.group === grp).map(def => (
                <ExamField key={def.id} def={def} value={profile.exams[def.id] ?? null} onChange={v => props.setExam(def.id, v)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Страны, уровень обучения и бюджет</h2>
        <div className="field" style={{ marginBottom: 18 }}>
          <span className="field-label">Интересующие страны (если не выбрать — учитываются все)</span>
          <div className="chips">
            {COUNTRIES.map(c => <Chip key={c} active={profile.countries.includes(c)} onClick={() => props.toggleCountry(c)}>{c}</Chip>)}
          </div>
        </div>
        <div className="field" style={{ marginBottom: 18 }}>
          <span className="field-label">Уровень обучения (если не выбрать — учитываются все)</span>
          <div className="chips">
            {LEVELS.map(l => <Chip key={l} active={profile.levels.includes(l)} onClick={() => props.toggleLevel(l)}>{l}</Chip>)}
          </div>
        </div>
        <Field label={"Бюджет на обучение в год, $ (без проживания) — " + profile.budget.toLocaleString("ru-RU")}>
          <div className="range-row" style={{ maxWidth: 420 }}>
            <input type="range" min={0} max={60000} step={1000} value={profile.budget}
              onChange={e => setProfile(p => ({ ...p, budget: parseInt(e.target.value) }))} />
            <span className="range-val">${(profile.budget / 1000).toFixed(0)}k</span>
          </div>
        </Field>
      </div>

      <div className="panel">
        <h2>Достижения<small>Олимпиады, спорт, творчество, волонтёрство и лидерский опыт — влияют на процент соответствия, особенно для грантов</small></h2>
        <div className="ach-row">
          <select value={props.newAchCategory} onChange={e => props.setNewAchCategory(e.target.value)}>
            {ACHIEVEMENT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <input value={props.newAchievement} onChange={e => props.setNewAchievement(e.target.value)}
            onKeyDown={e => e.key === "Enter" && props.addAchievement()}
            placeholder="Например, победа в республиканской олимпиаде по математике" />
          <button className="btn" onClick={props.addAchievement}><Plus size={15} /> Добавить</button>
        </div>
        {profile.achievements.length === 0 ? (
          <div className="empty">Пока нет добавленных достижений</div>
        ) : (
          <div className="ach-groups">
            {props.achGroups.map(g => (
              <div key={g.id}>
                <div className="ach-group-title">{g.label}</div>
                <div className="ach-list">
                  {g.items.map(a => (
                    <div className="ach-item" key={a.index}>
                      {a.text}
                      <button onClick={() => props.removeAchievement(a.index)}><X size={15} /></button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/* ============================= ВКЛАДКА: ПОДБОР ============================= */

function MatchTab(props: {
  results: ScoredItem[]; filterType: string; setFilterType: (v: string) => void;
  filterCountry: string; setFilterCountry: (v: string) => void;
  filterLevel: string; setFilterLevel: (v: string) => void;
  sortBy: string; setSortBy: (v: string) => void; minScore: number; setMinScore: (v: number) => void;
  openId: string | null; setOpenId: (v: string | null) => void;
  savedKeySet: Set<string>; toggleSave: (t: ItemType, id: number) => void;
  savedItemFor: (t: ItemType, id: number) => SavedItem | undefined;
  toggleChecklistItem: (t: ItemType, id: number, i: number) => void;
  setEssayField: (t: ItemType, id: number, field: "essay_status" | "essay_draft", v: string) => void;
}) {
  const { results } = props;
  return (
    <>
      <div className="view-head">
        <div className="eyebrow">Шаг 2</div>
        <h1>Подбор университетов и грантов</h1>
        <p>Процент рассчитывается на сервере (Django + pandas) по оценкам, языку, бюджету, специальности,
          стране, уровню программы и достижениям.</p>
      </div>

      <div className="disclaimer">
        <Info size={14} />
        <div>
          Это оценка того, насколько ваш профиль формально закрывает опубликованные пороги вуза или гранта —
          не прогноз поступления и не гарантия финансирования. Данные проверены: {DATA_VERIFIED}.
        </div>
      </div>

      <div className="match-layout">
        <aside className="filters-aside">
          <div className="fb-block">
            <span className="fb-label"><Filter size={13} /> Тип</span>
            <select value={props.filterType} onChange={e => props.setFilterType(e.target.value)}>
              <option value="all">Всё</option>
              <option value="university">Университеты</option>
              <option value="grant">Гранты</option>
            </select>
          </div>
          <div className="fb-block">
            <span className="fb-label"><MapPin size={13} /> Страна</span>
            <select value={props.filterCountry} onChange={e => props.setFilterCountry(e.target.value)}>
              <option>Все страны</option>
              {COUNTRIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="fb-block">
            <span className="fb-label"><GraduationCap size={13} /> Уровень обучения</span>
            <select value={props.filterLevel} onChange={e => props.setFilterLevel(e.target.value)}>
              <option>Все уровни</option>
              {LEVELS.map(l => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="fb-block">
            <span className="fb-label"><ArrowUpDown size={13} /> Сортировка</span>
            <select value={props.sortBy} onChange={e => props.setSortBy(e.target.value)}>
              <option value="score">По проценту соответствия</option>
              <option value="deadline">По дедлайну</option>
              <option value="name">По названию</option>
            </select>
          </div>
          <div className="fb-block">
            <span className="fb-label"><SlidersHorizontal size={13} /> Мин. процент: {props.minScore}</span>
            <input type="range" min={0} max={100} step={5} value={props.minScore} onChange={e => props.setMinScore(parseInt(e.target.value))} />
          </div>
          <div className="fb-count">Найдено: {results.length}</div>
        </aside>

        <div className="results-col">
          {results.length === 0 ? (
            <div className="empty">Ничего не найдено — смягчите фильтры или снизьте минимальный процент</div>
          ) : (
            <div className="card-list">
              {results.map(item => {
                const key = item.type + ":" + item.id;
                const saved = props.savedKeySet.has(key);
                const savedRow = props.savedItemFor(item.type, item.id);
                const cat = categoryInfo(admissionCategory(item));
                const totalCost = estimateTotalCost(item);
                return (
                  <div className="card" key={key}>
                    <div className="card-body">
                      <div className="card-top">
                        <span className="card-type-tag">{item.type === "university" ? "Университет" : "Грант"}</span>
                        {item.type === "university" && <span className="card-type-tag">{(item as University).ranking}</span>}
                        {item.type === "grant" && (
                          <span className="card-type-tag" style={{ color: competitivenessInfo((item as Grant).competitiveness).color, borderColor: competitivenessInfo((item as Grant).competitiveness).color }}>
                            {competitivenessInfo((item as Grant).competitiveness).label}
                          </span>
                        )}
                        <span className="card-type-tag" style={{ color: cat.color, borderColor: cat.color }}>{cat.label}</span>
                        <span className="card-verified">данные проверены: {DATA_VERIFIED}</span>
                      </div>
                      <div className="card-title">{item.name}</div>
                      <div className="card-meta">
                        <span><MapPin size={13} /> {item.country}{item.city ? ", " + item.city : ""}</span>
                        <span><Languages size={13} /> реф. IELTS {item.min_ielts}</span>
                        <span><Star size={13} /> реф. GPA {item.min_gpa}</span>
                        <span><DollarSign size={13} /> {item.type === "university" ? formatMoney((item as University).tuition) + "/год" : (item as Grant).coverage}</span>
                        <span><Calendar size={13} /> до {formatDate(item.deadline)}</span>
                        <span><GraduationCap size={13} /> {item.levels.join(" / ")}</span>
                        {item.type === "university" && totalCost != null && (
                          <span><DollarSign size={13} /> с проживанием ≈ {formatUSD(totalCost)}/год</span>
                        )}
                      </div>
                      <div className="card-desc">{item.description}</div>
                      <button className="details-toggle" onClick={() => props.setOpenId(props.openId === key ? null : key)}>
                        {props.openId === key ? "Скрыть разбор соответствия" : "Показать разбор соответствия"}
                      </button>
                      {props.openId === key && (
                        <div className="breakdown">
                          {item.parts.map(pt => <BreakdownBar key={pt.label} label={pt.label} pct={pt.pct} warn={pt.warn} />)}
                        </div>
                      )}
                      {saved && savedRow && (
                        <div className="prep-grid">
                          <ChecklistPanel itemType={item.type} checked={savedRow.checklist} onToggle={i => props.toggleChecklistItem(item.type, item.id, i)} />
                          <EssayTracker status={savedRow.essay_status} draft={savedRow.essay_draft}
                            onStatusChange={v => props.setEssayField(item.type, item.id, "essay_status", v)}
                            onDraftChange={v => props.setEssayField(item.type, item.id, "essay_draft", v)} />
                        </div>
                      )}
                    </div>
                    <div className="card-actions">
                      <MatchBadge score={item.score} />
                      <button className={"save-btn" + (saved ? " save-btn-active" : "")} onClick={() => props.toggleSave(item.type, item.id)}>
                        <Bookmark size={13} /> {saved ? "Сохранено" : "Сохранить"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ============================= ВКЛАДКА: КАРТА ============================= */

function MapTab(props: {
  universities: University[]; scoreMap: Map<string, { score: number; parts: ScorePart[] }>;
  selectedUni?: University; selectedMapId: number | null; setSelectedMapId: (id: number) => void;
  setFilterCountry: (v: string) => void; setFilterType: (v: string) => void; setTab: (v: string) => void;
}) {
  const { universities, scoreMap, selectedUni } = props;
  const selectedScore = selectedUni ? scoreMap.get("university:" + selectedUni.id)?.score ?? 0 : 0;
  return (
    <>
      <div className="view-head">
        <div className="eyebrow">Карта</div>
        <h1>Университеты на карте мира</h1>
        <p>Цвет точки отражает процент соответствия вашему профилю (не шанс поступления).</p>
      </div>
      <div className="map-layout">
        <div className="map-wrap">
          <svg viewBox="0 0 1000 500" className="world-svg">
            <rect width={1000} height={500} className="ocean" />
            <polygon className="continent" points="160,70 210,62 255,78 290,105 300,140 285,175 265,205 245,235 220,255 195,235 175,205 155,175 140,140 135,105 145,80" />
            <polygon className="continent" points="235,258 265,270 285,300 290,345 280,390 265,430 245,460 220,455 205,415 200,370 205,320 215,280" />
            <polygon className="continent" points="485,190 520,182 550,195 565,230 562,275 555,320 545,365 525,405 500,422 478,405 462,365 458,320 460,270 465,225" />
            <polygon className="continent" points="475,95 500,68 545,58 600,60 660,62 720,65 780,72 830,85 870,100 895,125 890,150 865,140 830,150 800,170 820,195 800,220 770,235 740,220 715,200 690,215 660,205 630,190 600,175 570,160 545,150 520,140 500,120 480,110" />
            <polygon className="continent" points="895,130 906,140 900,157 889,148" />
            <polygon className="continent" points="800,335 845,325 885,335 915,355 910,385 875,400 835,398 800,385 785,360" />
            {universities.map(u => {
              const [x, y] = toXY(u.lat, u.lng);
              const s = scoreMap.get("university:" + u.id)?.score ?? 0;
              const color = tierInfo(s).color;
              const active = props.selectedMapId === u.id;
              return (
                <circle key={u.id} cx={x} cy={y} r={active ? 9 : 6} fill={color} stroke="#fff" strokeWidth={1.5}
                  className="map-dot" onClick={() => props.setSelectedMapId(u.id)}>
                  <title>{u.name} — {u.city}, {u.country} · {s}%</title>
                </circle>
              );
            })}
          </svg>
        </div>
        <div className="map-info">
          {selectedUni ? (
            <>
              <div className="map-info-tier" style={{ color: tierInfo(selectedScore).color }}>
                {tierInfo(selectedScore).label} · {selectedScore}%
              </div>
              <div className="map-info-title">{selectedUni.name}</div>
              <div className="map-info-meta"><MapPin size={13} /> {selectedUni.city}, {selectedUni.country}</div>
              <div className="map-info-desc">{selectedUni.description}</div>
              <div className="map-info-facts">
                <span><Globe size={13} /> {selectedUni.language}</span>
                <span><DollarSign size={13} /> {formatMoney(selectedUni.tuition)}/год</span>
                <span><GraduationCap size={13} /> {selectedUni.levels.join(" / ")}</span>
                <span><Calendar size={13} /> до {formatDate(selectedUni.deadline)}</span>
              </div>
              <button className="btn" onClick={() => { props.setFilterCountry(selectedUni.country); props.setFilterType("university"); props.setTab("match"); }}>
                Смотреть в подборе <ChevronRight size={14} />
              </button>
            </>
          ) : <div className="empty">Нажмите на точку на карте, чтобы увидеть университет</div>}
        </div>
      </div>
    </>
  );
}

/* ============================= ВКЛАДКА: СРАВНЕНИЕ ============================= */

function CompareTab(props: {
  savedItems: ScoredItem[]; toggleSave: (t: ItemType, id: number) => void; handlePrint: () => void;
  savedItemFor: (t: ItemType, id: number) => SavedItem | undefined;
  toggleChecklistItem: (t: ItemType, id: number, i: number) => void;
  setEssayField: (t: ItemType, id: number, field: "essay_status" | "essay_draft", v: string) => void;
}) {
  const { savedItems } = props;
  return (
    <>
      <div className="view-head no-print">
        <div className="eyebrow">Шаг 3</div>
        <h1>Сравнение сохранённых вариантов</h1>
        <p>Университеты и гранты, сохранённые на вкладке «Подбор».</p>
      </div>
      {savedItems.length === 0 ? (
        <div className="empty no-print">Вы ещё не сохранили ни одного варианта</div>
      ) : (
        <div className="print-area">
          <div className="print-header">Компас — сводка по выбранным вариантам</div>

          <div className="panel no-print">
            <h2>Баланс стратегии<small>Как сохранённые варианты распределены по амбициозности</small></h2>
            <div className="balance-row">
              {(["safety", "match", "reach"] as const).map(cat => {
                const items = savedItems.filter(it => admissionCategory(it) === cat);
                const info = categoryInfo(cat);
                return (
                  <div key={cat} className="balance-col">
                    <div className="balance-count" style={{ color: info.color }}>{items.length}</div>
                    <div className="balance-label">{info.label}</div>
                    <div className="balance-items">{items.map(it => it.name).join(", ") || "—"}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="no-print" style={{ marginBottom: 14 }}>
            <button className="btn btn-ghost" onClick={props.handlePrint}><Printer size={14} /> Экспорт сводки (печать / PDF)</button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Параметр</th>
                  {savedItems.map(it => (
                    <th key={it.type + it.id}>
                      {it.name}
                      <div className="no-print"><button className="rm-link" onClick={() => props.toggleSave(it.type, it.id)}>убрать</button></div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr><td>Тип</td>{savedItems.map(it => <td key={it.type + it.id}>{it.type === "university" ? "Университет" : "Грант"}</td>)}</tr>
                <tr><td>Категория</td>{savedItems.map(it => <td key={it.type + it.id} style={{ color: categoryInfo(admissionCategory(it)).color }}>{categoryInfo(admissionCategory(it)).label}</td>)}</tr>
                <tr><td>Страна</td>{savedItems.map(it => <td key={it.type + it.id}>{it.country}</td>)}</tr>
                <tr><td>Плата за обучение</td>{savedItems.map(it => <td key={it.type + it.id}>{it.type === "university" ? formatMoney((it as University).tuition) + "/год" : (it as Grant).coverage}</td>)}</tr>
                <tr><td>Полная стоимость (оценка)</td>{savedItems.map(it => {
                  const c = estimateTotalCost(it);
                  return <td key={it.type + it.id}>{c != null ? formatUSD(c) + "/год" : "—"}</td>;
                })}</tr>
                <tr><td>Дедлайн</td>{savedItems.map(it => <td key={it.type + it.id}>{formatDate(it.deadline)}</td>)}</tr>
                <tr><td>Документы готовы</td>{savedItems.map(it => {
                  const row = props.savedItemFor(it.type, it.id);
                  const pr = checklistProgress(it.type, row?.checklist || {});
                  return <td key={it.type + it.id}>{pr.done}/{pr.total}</td>;
                })}</tr>
                <tr><td>Соответствие</td>{savedItems.map(it => (
                  <td key={it.type + it.id}>
                    <b style={{ color: tierInfo(it.score).color, fontSize: 16 }}>{it.score}%</b>
                    <div style={{ fontSize: 11, color: tierInfo(it.score).color }}>{tierInfo(it.score).label}</div>
                  </td>
                ))}</tr>
              </tbody>
            </table>
            <div className="table-note">* полная стоимость — грубая оценка. Данные проверены: {DATA_VERIFIED}.</div>
          </div>

          <div className="panel no-print" style={{ marginTop: 22 }}>
            <h2>Подготовка по каждому варианту<small>Чек-лист документов и статус эссе — сохраняется на сервере</small></h2>
            <div className="prep-list">
              {savedItems.map(it => {
                const row = props.savedItemFor(it.type, it.id);
                if (!row) return null;
                return (
                  <div key={it.type + it.id} className="prep-item-row">
                    <div className="prep-item-title">{it.name}</div>
                    <div className="prep-grid">
                      <ChecklistPanel itemType={it.type} checked={row.checklist} onToggle={i => props.toggleChecklistItem(it.type, it.id, i)} />
                      <EssayTracker status={row.essay_status} draft={row.essay_draft}
                        onStatusChange={v => props.setEssayField(it.type, it.id, "essay_status", v)}
                        onDraftChange={v => props.setEssayField(it.type, it.id, "essay_draft", v)} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ============================= ВКЛАДКА: ДЕДЛАЙНЫ ============================= */

function DeadlinesTab({ savedItems }: { savedItems: ScoredItem[] }) {
  return (
    <>
      <div className="view-head">
        <div className="eyebrow">Шаг 4</div>
        <h1>Дедлайны</h1>
        <p>Сохранённые варианты, отсортированные по близости дедлайна подачи документов.</p>
      </div>
      {savedItems.length === 0 ? (
        <div className="empty">Сохраните варианты на вкладке «Подбор», чтобы отслеживать их дедлайны</div>
      ) : (
        [...savedItems].sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime()).map(it => {
          const days = daysUntil(it.deadline);
          const u = urgency(days);
          return (
            <div className="dl-row" key={it.type + it.id}>
              <div className="dl-dot" style={{ background: u.color }} />
              <div className="dl-body">
                <div className="dl-name">{it.name}</div>
                <div className="dl-meta">{it.type === "university" ? "Университет" : "Грант"} · {it.country} · до {formatDate(it.deadline)}</div>
              </div>
              <div>
                <div className="dl-days" style={{ color: u.color }}>{days >= 0 ? days : "—"}</div>
                <div className="dl-days-label">{days >= 0 ? "дней · " + u.label : u.label}</div>
              </div>
            </div>
          );
        })
      )}
    </>
  );
}

/* ============================= СТИЛИ ============================= */

function GlobalStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap');
      * { box-sizing: border-box; }
      html, body { margin: 0; height: 100%; width: 100%; }
      .app {
        --ink: #33101F; --ink2: #4A1B30; --ink3: #8C6E78;
        --paper: #FDF2F6; --paper2: #FFFFFF; --line: #F1D9E3;
        --rose: #D6336C; --rose-deep: #9D174D; --coral: #E8748C; --mauve: #B98CA0;
        --green: #4C7A5D; --red: #C2185B;
        font-family: 'Inter', sans-serif; background: var(--paper); color: var(--ink);
        min-height: 100vh; width: 100%; display: flex;
      }
      .app h1, .app h2, .app h3, .ring-num { font-family: 'PT Serif', serif; }

      .auth-screen { min-height: 100vh; width: 100%; display: flex; align-items: center; justify-content: center;
        background: #FDF2F6; font-family: 'Inter', sans-serif; }
      .auth-card { background: #fff; border: 1px solid #F1D9E3; border-radius: 10px; padding: 36px 34px; width: 360px; }
      .auth-title { font-family: 'PT Serif', serif; font-size: 22px; margin: 0 0 18px; }
      .auth-error { color: #C2185B; font-size: 12.5px; margin-top: 10px; }
      .auth-switch { background: none; border: none; color: #9D174D; font-size: 12.5px; margin-top: 16px; cursor: pointer; display: block; }

      .rail { width: 220px; flex-shrink: 0; background: var(--ink); color: #FBE7EF; padding: 28px 18px;
        position: sticky; top: 0; height: 100vh; overflow-y: auto; display: flex; flex-direction: column; }
      .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; }
      .brand-mark { width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid var(--rose); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .brand-text { font-family: 'PT Serif', serif; font-size: 19px; }
      .brand-sub { font-size: 10.5px; color: #D9AFC1; margin-top: 1px; }
      .brand-author { font-size: 10px; color: #C98CA5; margin-bottom: 26px; }
      .rail-nav { display: flex; flex-direction: column; gap: 3px; margin-bottom: auto; }
      .rail-btn { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: transparent; border: none;
        color: #E3C1D1; text-align: left; border-radius: 3px; cursor: pointer; font-size: 14.5px; border-left: 2px solid transparent; }
      .rail-btn:hover { background: rgba(255,255,255,0.07); }
      .rail-btn-active { background: rgba(214,51,108,0.22); color: #FBE7EF; border-left: 2px solid var(--rose); }
      .rail-foot { padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.14); margin-top: 18px; }
      .rail-foot-label { font-size: 11px; color: #D9AFC1; margin-bottom: 6px; }
      .meter { height: 5px; background: rgba(255,255,255,0.16); border-radius: 3px; overflow: hidden; }
      .meter-fill { height: 100%; background: var(--rose); }
      .rail-logout { margin-top: 14px; background: none; border: 1px solid rgba(255,255,255,0.25); color: #E3C1D1;
        border-radius: 5px; padding: 7px 10px; font-size: 12px; cursor: pointer; display: flex; align-items: center; gap: 6px; }

      .content { flex: 1; min-width: 0; padding: 40px 48px 60px; width: 100%; }
      .view-head { margin-bottom: 28px; }
      .eyebrow { font-size: 13px; color: var(--rose-deep); margin-bottom: 6px; font-weight: 600; }
      .view-head h1 { font-size: 30px; font-weight: 700; margin: 0 0 8px; }
      .view-head p { color: var(--ink3); max-width: 68ch; line-height: 1.55; margin: 0; font-size: 14.5px; }
      .disclaimer { display: flex; gap: 10px; background: var(--paper); border: 1px solid var(--line); border-left: 3px solid var(--rose);
        border-radius: 6px; padding: 12px 14px; font-size: 12.5px; color: var(--ink2); margin-bottom: 20px; line-height: 1.55; }
      .disclaimer svg { flex-shrink: 0; margin-top: 2px; color: var(--rose-deep); }
      .panel { background: var(--paper2); border: 1px solid var(--line); border-radius: 8px; padding: 26px 28px; margin-bottom: 22px; }
      .panel h2 { font-size: 18px; margin: 0 0 18px; font-weight: 700; }
      .panel h2 small { display: block; font-family: 'Inter'; font-weight: 400; font-size: 12.5px; color: var(--ink3); margin-top: 3px; }
      .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
      .field { display: flex; flex-direction: column; gap: 6px; }
      .field-label { font-size: 12.5px; color: var(--ink3); }
      .field input, .field select, select, textarea { font-family: 'Inter'; font-size: 14px; padding: 9px 10px; border: 1px solid var(--line);
        border-radius: 5px; background: var(--paper2); color: var(--ink); }
      .range-row { display: flex; align-items: center; gap: 10px; }
      .range-row input[type=range] { flex: 1; accent-color: var(--rose); }
      .range-val { font-family: 'PT Serif', serif; font-size: 15px; min-width: 70px; text-align: right; }
      .chips { display: flex; flex-wrap: wrap; gap: 8px; }
      .chip { font-size: 13px; padding: 6px 12px; border-radius: 20px; border: 1px solid var(--line); background: var(--paper2); color: var(--ink2); cursor: pointer; }
      .chip-active { background: var(--rose); color: #fff; border-color: var(--rose); }
      .chip-sm { font-size: 12px; padding: 5px 10px; display: inline-flex; align-items: center; gap: 5px; }
      .exam-group { margin-bottom: 20px; }
      .exam-group-title { font-size: 12.5px; font-weight: 700; color: var(--rose-deep); margin-bottom: 10px; }
      .exam-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 24px; }
      .exam-field { display: flex; flex-direction: column; gap: 6px; }
      .exam-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .exam-hint { font-size: 11.5px; color: var(--ink3); }
      .ach-row { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
      .ach-row select { min-width: 190px; }
      .ach-row input { flex: 1; min-width: 220px; }
      .btn { font-size: 13.5px; font-weight: 600; padding: 9px 15px; border-radius: 5px; border: 1px solid var(--rose);
        background: var(--rose); color: #fff; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
      .btn-ghost { background: transparent; color: var(--ink); border: 1px solid var(--line); }
      .ach-groups { display: flex; flex-direction: column; gap: 16px; }
      .ach-group-title { font-size: 12.5px; font-weight: 700; color: var(--rose-deep); margin-bottom: 8px; }
      .ach-list { display: flex; flex-direction: column; gap: 7px; }
      .ach-item { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: var(--paper);
        border: 1px solid var(--line); border-radius: 5px; font-size: 13.5px; }
      .ach-item button { background: none; border: none; color: var(--ink3); cursor: pointer; }
      .match-layout { display: flex; gap: 24px; align-items: flex-start; }
      .filters-aside { width: 230px; flex-shrink: 0; background: var(--paper2); border: 1px solid var(--line); border-radius: 8px;
        padding: 18px; position: sticky; top: 20px; display: flex; flex-direction: column; }
      .fb-block { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; }
      .fb-label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink3); font-weight: 600; }
      .fb-block select { width: 100%; font-size: 13px; padding: 7px 9px; }
      .fb-block input[type=range] { width: 100%; accent-color: var(--rose); }
      .fb-count { font-size: 12px; color: var(--ink3); padding-top: 10px; border-top: 1px solid var(--line); }
      .results-col { flex: 1; min-width: 0; }
      .card-list { display: flex; flex-direction: column; gap: 12px; }
      .card { display: flex; gap: 18px; padding: 18px 20px; background: var(--paper2); border: 1px solid var(--line);
        border-radius: 8px; align-items: center; }
      .card-body { flex: 1; min-width: 0; }
      .card-top { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
      .card-type-tag { font-size: 10.5px; padding: 2px 8px; border-radius: 20px; border: 1px solid var(--line); color: var(--ink3); }
      .card-verified { font-size: 10px; color: var(--ink3); margin-left: auto; }
      .card-title { font-family: 'PT Serif', serif; font-size: 17px; font-weight: 700; margin: 4px 0 6px; }
      .card-meta { display: flex; flex-wrap: wrap; gap: 13px; font-size: 12.5px; color: var(--ink3); margin-bottom: 8px; }
      .card-meta span { display: flex; align-items: center; gap: 4px; }
      .card-desc { font-size: 13.5px; color: var(--ink2); line-height: 1.5; max-width: 68ch; }
      .card-actions { display: flex; flex-direction: column; align-items: center; gap: 10px; flex-shrink: 0; }
      .save-btn { background: none; border: 1px solid var(--line); border-radius: 5px; padding: 6px 10px; cursor: pointer;
        font-size: 12px; display: flex; gap: 5px; align-items: center; }
      .save-btn-active { background: var(--rose); color: #fff; border-color: var(--rose); }
      .match-badge { display: flex; flex-direction: column; align-items: center; gap: 5px; width: 104px; }
      .ring { position: relative; display: flex; align-items: center; justify-content: center; }
      .ring-num { position: absolute; font-weight: 700; font-size: 19px; }
      .ring-label { font-size: 10.5px; text-align: center; font-weight: 600; line-height: 1.25; }
      .ring-sub { font-size: 9px; color: var(--ink3); text-align: center; }
      .breakdown { margin-top: 10px; padding-top: 12px; border-top: 1px dashed var(--line); display: flex; flex-direction: column; gap: 8px; }
      .bd-row { display: flex; align-items: center; gap: 10px; font-size: 11.5px; color: var(--ink3); }
      .bd-label { width: 170px; flex-shrink: 0; }
      .bd-track { flex: 1; height: 6px; background: var(--paper); border-radius: 4px; overflow: hidden; border: 1px solid var(--line); }
      .bd-fill { height: 100%; background: var(--rose); border-radius: 4px; }
      .bd-word { width: 56px; flex-shrink: 0; text-align: right; font-weight: 600; color: var(--ink2); }
      .details-toggle { background: none; border: none; color: var(--rose-deep); font-size: 12.5px; cursor: pointer; padding: 0; margin-top: 8px; }
      .prep-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 14px; }
      .prep-block { background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 14px 16px; }
      .prep-block-head { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; font-weight: 700; color: var(--rose-deep); margin-bottom: 10px; }
      .prep-progress { font-weight: 600; color: var(--ink3); }
      .task-list { display: flex; flex-direction: column; gap: 7px; }
      .task-item { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--ink2); cursor: pointer; }
      .task-item input { accent-color: var(--rose); }
      .task-done { text-decoration: line-through; color: var(--ink3); }
      .essay-box { width: 100%; resize: vertical; }
      .prep-list { display: flex; flex-direction: column; gap: 18px; }
      .prep-item-row { border-top: 1px dashed var(--line); padding-top: 16px; }
      .prep-item-row:first-child { border-top: none; padding-top: 0; }
      .prep-item-title { font-family: 'PT Serif', serif; font-weight: 700; font-size: 15px; }
      .balance-row { display: flex; gap: 16px; flex-wrap: wrap; }
      .balance-col { flex: 1; min-width: 180px; background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 14px 16px; }
      .balance-count { font-family: 'PT Serif', serif; font-size: 26px; font-weight: 700; }
      .balance-label { font-size: 12.5px; font-weight: 600; color: var(--ink2); margin: 2px 0 8px; }
      .balance-items { font-size: 11.5px; color: var(--ink3); line-height: 1.5; }
      .compare-table { width: 100%; border-collapse: collapse; background: var(--paper2); border: 1px solid var(--line); }
      .compare-table th, .compare-table td { border: 1px solid var(--line); padding: 10px 14px; font-size: 13px; text-align: left; vertical-align: top; }
      .compare-table th { background: var(--paper); font-weight: 600; color: var(--ink3); font-size: 12px; }
      .compare-table td:first-child, .compare-table th:first-child { font-weight: 600; color: var(--ink3); width: 160px; }
      .rm-link { background: none; border: none; color: var(--red); font-size: 11.5px; cursor: pointer; padding: 0; margin-top: 6px; }
      .table-note { font-size: 11.5px; color: var(--ink3); margin-top: 10px; }
      .dl-row { display: flex; align-items: center; gap: 16px; padding: 14px 18px; background: var(--paper2); border: 1px solid var(--line);
        border-radius: 8px; margin-bottom: 10px; }
      .dl-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
      .dl-body { flex: 1; min-width: 0; }
      .dl-name { font-family: 'PT Serif', serif; font-weight: 700; font-size: 14.5px; }
      .dl-meta { font-size: 12px; color: var(--ink3); margin-top: 2px; }
      .dl-days { font-family: 'PT Serif', serif; font-size: 20px; min-width: 90px; text-align: right; }
      .dl-days-label { font-size: 10.5px; color: var(--ink3); text-align: right; }
      .map-layout { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
      .map-wrap { flex: 1; min-width: 320px; background: var(--paper2); border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
      .world-svg { width: 100%; height: auto; display: block; }
      .ocean { fill: var(--paper); }
      .continent { fill: #F6D6E3; stroke: #EBB9CE; stroke-width: 1.5; }
      .map-dot { cursor: pointer; }
      .map-info { width: 300px; flex-shrink: 0; background: var(--paper2); border: 1px solid var(--line); border-radius: 8px; padding: 20px; position: sticky; top: 20px; }
      .map-info-tier { font-size: 11.5px; font-weight: 700; margin-bottom: 6px; text-transform: uppercase; }
      .map-info-title { font-family: 'PT Serif', serif; font-size: 18px; font-weight: 700; margin-bottom: 6px; }
      .map-info-meta { display: flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--ink3); margin-bottom: 10px; }
      .map-info-desc { font-size: 13.5px; color: var(--ink2); line-height: 1.5; margin-bottom: 14px; }
      .map-info-facts { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; font-size: 12.5px; color: var(--ink3); }
      .map-info-facts span { display: flex; align-items: center; gap: 5px; }
      .empty { padding: 40px 20px; text-align: center; color: var(--ink3); border: 1px dashed var(--line); border-radius: 8px; background: var(--paper2); }
      .footer-credit { margin-top: 50px; padding-top: 20px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--ink3); text-align: center; }
      .print-header { display: none; }
      @media print {
        .no-print { display: none !important; }
        .rail { display: none !important; }
        .content { padding: 0; }
        .print-header { display: block; font-family: 'PT Serif', serif; font-size: 16px; font-weight: 700; margin-bottom: 16px; }
      }
      @media (max-width: 860px) {
        .app { flex-direction: column; }
        .rail { width: 100%; height: auto; position: relative; flex-direction: row; align-items: center; padding: 14px 16px; overflow-x: auto; }
        .brand-author { display: none; }
        .rail-nav { flex-direction: row; margin-bottom: 0; }
        .rail-foot { display: none; }
        .content { padding: 24px 18px 60px; }
        .grid-2, .exam-grid, .prep-grid { grid-template-columns: 1fr; }
        .card { flex-direction: column; align-items: flex-start; }
        .card-actions { flex-direction: row; align-self: flex-end; }
        .match-layout, .map-layout { flex-direction: column; }
        .filters-aside, .map-info { width: 100%; position: relative; top: 0; }
      }
    `}</style>
  );
}
