import { authedFetch } from "@/lib/authed-fetch";
import { GuildExamPayload } from "@/app/api/ai/guild-exam/route";
import { Skill } from "@/types/database";
import { OwlReply, OwlHistoryTurn, OwlContext } from "@/types/owl";

export interface CoachAdvice {
  diagnosis: string;
  muscleMemoryCue: string;
  actionableDrill: string;
}

export interface MnemonicResult {
  visualMnemonic: string;
  physicalAnchor: string;
  ruleOfThumb: string;
}

export interface VoiceGradingResult {
  transcribedText: string;
  matchScore: number;
  verdict: "Mastered" | "Near Native" | "Practicing";
  feedback: string;
  phoneticTip: string;
}

async function postJson<T>(url: string, body: Record<string, unknown>, fallbackError: string): Promise<T> {
  const res = await authedFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || fallbackError);
  }
  return (await res.json()) as T;
}

export const aiService = {
  async chatWithOwl(
    message: string,
    history: OwlHistoryTurn[] = [],
    context: OwlContext = {},
    forceMode?: "curriculum"
  ): Promise<OwlReply<Skill>> {
    const data = await postJson<OwlReply<Skill>>(
      "/api/ai/owl-chat",
      { message, history, context, forceMode },
      "Owl communication failed"
    );
    return {
      mode: data.mode || (data.skill ? "curriculum" : "chat"),
      owlMessage: data.owlMessage,
      quickReplies: data.quickReplies || [],
      suggestions: data.suggestions || [],
      profile: data.profile,
      skill: data.skill || null,
    };
  },

  async getCoachAdvice(params: {
    skillTitle: string;
    stepTitle: string;
    stepInstructions: string;
    userQuestion: string;
    learnerNote?: string;
  }): Promise<CoachAdvice> {
    return postJson<CoachAdvice>("/api/ai/coach", params, "Failed to get coaching advice");
  },

  async reworkStep(params: {
    skillTitle: string;
    stepTitle: string;
    stepInstructions: string;
    estimatedMinutes: number;
    direction: "easier" | "harder";
  }): Promise<{ title: string; instructions: string; estimated_minutes: number }> {
    return postJson<{ title: string; instructions: string; estimated_minutes: number }>(
      "/api/ai/rework-step",
      params,
      "Failed to rewrite the step"
    );
  },

  async getMnemonic(params: {
    skillTitle: string;
    stepTitle: string;
    stepInstructions: string;
  }): Promise<MnemonicResult> {
    return postJson<MnemonicResult>("/api/ai/mnemonic", params, "Failed to generate mnemonic");
  },

  async getGuildExam(params: {
    skillTitle: string;
    skillSummary?: string;
    steps?: unknown[];
    skillSlug?: string;
  }): Promise<{ exam: GuildExamPayload }> {
    return postJson<{ exam: GuildExamPayload }>("/api/ai/guild-exam", params, "Failed to load assessment");
  },

  async gradeVoice(
    audioFile: File | Blob | null,
    expectedText: string,
    language = "ru"
  ): Promise<VoiceGradingResult> {
    const formData = new FormData();
    if (audioFile) formData.append("audio", audioFile);
    formData.append("expectedText", expectedText);
    formData.append("language", language);

    const res = await authedFetch("/api/ai/grade-voice", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Failed to grade voice pronunciation");
    }

    return (await res.json()) as VoiceGradingResult;
  },
};
