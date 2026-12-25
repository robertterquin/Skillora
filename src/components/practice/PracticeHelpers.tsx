"use client";

import React, { useState } from "react";
import { Skill, SkillStep } from "@/types/database";
import { getDisciplinePracticeProfile } from "@/lib/discipline-practice";
import { aiService } from "@/services/aiService";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { AppIcon } from "../ui/AppIcon";
import { IconButton } from "../ui/IconButton";
import { buttonClasses } from "../ui/Button";

interface CoachAdvice {
  diagnosis: string;
  muscleMemoryCue: string;
  actionableDrill: string;
}

interface Mnemonic {
  visualMnemonic: string;
  physicalAnchor: string;
  ruleOfThumb: string;
}

function HelperPanel({
  icon,
  title,
  onClose,
  children,
}: {
  icon: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="w-full max-w-lg mt-4 p-5 rounded-2xl bg-white border border-surface-border shadow-xs text-left animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <AppIcon name={icon} className="w-4 h-4 text-ink-muted" />
          <h4 className="font-display font-bold text-sm text-ink">{title}</h4>
        </div>
        <IconButton icon="close" label={`Close ${title}`} variant="ghost" size="sm" onClick={onClose} />
      </div>
      {children}
    </section>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="p-3 text-center text-xs text-ink-muted font-semibold animate-pulse flex items-center justify-center gap-2">
      <AppIcon name="refresh-linear" className="w-4 h-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 p-3 rounded-xl bg-danger-light border border-danger-border text-sm text-danger-strong"
    >
      <AppIcon name="danger-circle-linear" className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function AdviceItem({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <strong className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</strong>
      <p className="text-sm text-ink-secondary mt-0.5">{text}</p>
    </div>
  );
}

interface PracticeHelpersProps {
  skill: Skill;
  step: SkillStep;
  learnerNote?: string;
}

export function PracticeHelpers({ skill, step, learnerNote }: PracticeHelpersProps) {
  const { user } = useAuth();
  const profile = getDisciplinePracticeProfile(skill, step);

  const [coachOpen, setCoachOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [advice, setAdvice] = useState<CoachAdvice | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  const [mnemonicOpen, setMnemonicOpen] = useState(false);
  const [mnemonicLoading, setMnemonicLoading] = useState(false);
  const [mnemonic, setMnemonic] = useState<Mnemonic | null>(null);
  const [mnemonicError, setMnemonicError] = useState<string | null>(null);

  const askCoach = async (preset?: string) => {
    const q = preset || question;
    if (!q.trim()) return;
    setCoachLoading(true);
    setCoachError(null);
    setCoachOpen(true);
    try {
      setAdvice(
        await aiService.getCoachAdvice({
          skillTitle: skill.title || "General",
          stepTitle: step.title,
          stepInstructions: step.instructions,
          userQuestion: q,
          learnerNote: learnerNote?.trim() || undefined,
        })
      );
    } catch (e: unknown) {
      setAdvice(null);
      setCoachError(e instanceof Error ? e.message : "Couldn't reach the coach right now. Please try again.");
    } finally {
      setCoachLoading(false);
    }
  };

  const generateMnemonic = async () => {
    setMnemonicLoading(true);
    setMnemonicError(null);
    setMnemonicOpen(true);
    try {
      setMnemonic(
        await aiService.getMnemonic({
          skillTitle: skill.title || "Discipline",
          stepTitle: step.title,
          stepInstructions: step.instructions,
        })
      );
    } catch (e: unknown) {
      setMnemonic(null);
      setMnemonicError(e instanceof Error ? e.message : "Couldn't write a memory aid right now. Please try again.");
    } finally {
      setMnemonicLoading(false);
    }
  };

  if (!user) {
    return (
      <p className="w-full max-w-lg mt-5 pt-4 border-t border-surface-border text-center text-sm text-ink-muted">
        <Link href="/signin" className="font-semibold text-ink underline underline-offset-2">
          Sign in
        </Link>{" "}
        to ask the coach or get a memory aid for this step.
      </p>
    );
  }

  return (
    <>
      <div className="w-full max-w-lg mt-5 pt-4 border-t border-surface-border flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setCoachOpen(!coachOpen)}
          aria-expanded={coachOpen}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          <AppIcon name="stars-minimalistic-linear" className="w-4 h-4" />
          <span>{profile.coachButtonLabel}</span>
        </button>
        <button type="button" onClick={generateMnemonic} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <AppIcon name="lightbulb-linear" className="w-4 h-4 text-info" />
          <span>Memory aid</span>
        </button>
      </div>

      {coachOpen && (
        <HelperPanel icon="stars-minimalistic-linear" title={profile.coachTitle} onClose={() => setCoachOpen(false)}>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {profile.coachSuggestions.map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => askCoach(sug.question)}
                className="px-2.5 py-1 rounded-lg bg-canvas hover:bg-surface-subtle border border-surface-border text-xs text-ink-secondary hover:text-ink transition cursor-pointer"
              >
                {sug.label}
              </button>
            ))}
          </div>

          <form
            className="flex items-center gap-2 mb-3"
            onSubmit={(e) => {
              e.preventDefault();
              askCoach();
            }}
          >
            <input
              type="text"
              placeholder={profile.coachInputPlaceholder}
              aria-label="Your question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 h-9 px-3 rounded-xl bg-canvas border border-surface-border text-sm text-ink focus:outline-none focus:border-ink"
            />
            <button type="submit" disabled={coachLoading || !question.trim()} className={buttonClasses({ size: "sm" })}>
              {coachLoading ? "Thinking…" : "Ask"}
            </button>
          </form>

          {coachLoading && <Loading label={profile.coachDiagnosingLabel} />}
          {coachError && !coachLoading && <ErrorNotice message={coachError} />}

          {advice && !coachLoading && (
            <div className="space-y-2.5 p-3.5 rounded-xl bg-canvas border border-surface-border">
              <AdviceItem label="Diagnosis" text={advice.diagnosis} />
              <AdviceItem label={profile.coachSecondCardLabel.replace(/:$/, "")} text={advice.muscleMemoryCue} />
              <AdviceItem label="Drill" text={advice.actionableDrill} />
            </div>
          )}
        </HelperPanel>
      )}

      {mnemonicOpen && (
        <HelperPanel icon="lightbulb-linear" title="Memory aid" onClose={() => setMnemonicOpen(false)}>
          {mnemonicLoading ? (
            <Loading label="Writing a memory aid…" />
          ) : mnemonicError ? (
            <ErrorNotice message={mnemonicError} />
          ) : mnemonic ? (
            <div className="space-y-2.5 p-3.5 rounded-xl bg-canvas border border-surface-border">
              <AdviceItem label="Mental model" text={mnemonic.visualMnemonic} />
              <AdviceItem label={profile.mnemonicAnchorLabel.replace(/:$/, "")} text={mnemonic.physicalAnchor} />
              <p className="pt-1 text-center text-sm font-semibold text-ink">&ldquo;{mnemonic.ruleOfThumb}&rdquo;</p>
            </div>
          ) : null}
        </HelperPanel>
      )}
    </>
  );
}
