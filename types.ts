export type ExamState = Record<string, number | null>;

export interface Achievement {
  id?: number;
  category: string;
  text: string;
}

export interface Profile {
  name: string;
  gpa: number;
  budget: number;
  specialty: string;
  countries: string[];
  levels: string[];
  exams: ExamState;
  achievements: Achievement[];
}

export interface University {
  id: number;
  name: string;
  country: string;
  city: string;
  lat: number;
  lng: number;
  specialties: string[];
  levels: string[];
  min_gpa: number;
  min_ielts: number;
  min_hsk: number | null;
  min_sat: number | null;
  min_ent: number | null;
  standardized_test: string;
  tuition: number;
  ranking: string;
  deadline: string;
  language: string;
  acceptance_rate: number | null;
  intl_students: number | null;
  housing: string;
  description: string;
}

export interface Grant {
  id: number;
  name: string;
  country: string;
  org: string;
  levels: string[];
  coverage: string;
  competitiveness: "moderate" | "high" | "extreme";
  min_gpa: number;
  min_ielts: number;
  min_hsk: number | null;
  specialties: string[];
  deadline: string;
  description: string;
}

export interface ScorePart {
  label: string;
  pct: number;
  warn?: boolean;
}

export interface ScoreEntry {
  id: number;
  score: number;
  parts: ScorePart[];
}

export interface MatchScoresResponse {
  universities: ScoreEntry[];
  grants: ScoreEntry[];
}

export type ItemType = "university" | "grant";

/** Университет или грант, дополненный расчётным score/parts и объединяющим типом. */
export type ScoredItem = (University | Grant) & {
  type: ItemType;
  score: number;
  parts: ScorePart[];
};

export interface SavedItem {
  id: number;
  item_type: ItemType;
  item_id: number;
  checklist: Record<string, boolean>;
  essay_status: string;
  essay_draft: string;
  created_at: string;
}

export interface ExamDef {
  id: string;
  label: string;
  group: "english" | "academic" | "national" | "local";
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
}
