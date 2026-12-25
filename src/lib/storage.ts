export const STORAGE_KEYS = {
  enrolledSkills: "skillora_enrolled_skills",
  completedSteps: "skillora_completed_steps",
  certifiedSkills: "skillora_guild_certified_skills",
  customAiSkills: "skillora_custom_ai_skills",
  studioView: "skillora_repertoire_view",
  interest: "skillora_interest",
  stepNotes: "skillora_step_notes",
  stepCompletedAt: "skillora_step_completed_at",
  recapDismissed: "skillora_recap_dismissed",
  refresherLater: "skillora_refresher_later",
  spacedRepetition: "skillora_spaced_repetition_v1",
  owlConsultations: "skillora_owl_consultations",
  activeConsultationId: "skillora_active_consultation_id",
  owlProfile: "skillora_owl_profile",
  lastUserId: "skillora_last_user_id",
} as const;

const USER_SCOPED_KEYS: readonly string[] = [
  STORAGE_KEYS.enrolledSkills,
  STORAGE_KEYS.completedSteps,
  STORAGE_KEYS.certifiedSkills,
  STORAGE_KEYS.customAiSkills,
  STORAGE_KEYS.interest,
  STORAGE_KEYS.stepNotes,
  STORAGE_KEYS.stepCompletedAt,
  STORAGE_KEYS.recapDismissed,
  STORAGE_KEYS.refresherLater,
  STORAGE_KEYS.spacedRepetition,
  STORAGE_KEYS.owlConsultations,
  STORAGE_KEYS.activeConsultationId,
  STORAGE_KEYS.owlProfile,
  STORAGE_KEYS.lastUserId,
];

export function clearUserLocalData(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of USER_SCOPED_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}

export function readString(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeString(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
  }
}
