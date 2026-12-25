"use client";

import React, { useEffect, useRef, useState } from "react";
import { aiService } from "@/services/aiService";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/cn";
import { AppIcon } from "../ui/AppIcon";
import { IconButton } from "../ui/IconButton";

interface VoiceGrade {
  transcribedText: string;
  matchScore: number;
  verdict: string;
  feedback: string;
  phoneticTip: string;
}

interface PronunciationToolsProps {
  sample: string;
  language: string;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
}

const pill =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer";

export function PronunciationTools({ sample, language, isSpeaking, onSpeak }: PronunciationToolsProps) {
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [result, setResult] = useState<VoiceGrade | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      if (recorderRef.current && recorderRef.current.state === "recording") {
        recorderRef.current.onstop = null;
        try {
          recorderRef.current.stop();
        } catch {
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const grade = async (audio: Blob) => {
    if (!mountedRef.current) return;
    setIsGrading(true);
    setError(null);
    setShowResult(true);
    try {
      const graded = await aiService.gradeVoice(audio, sample, language);
      if (mountedRef.current) setResult(graded);
    } catch (err) {
      if (mountedRef.current) {
        setResult(null);
        setError(err instanceof Error ? err.message : "Couldn't grade your pronunciation. Please try again.");
      }
    } finally {
      if (mountedRef.current) setIsGrading(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      if (stopTimerRef.current) {
        clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setShowResult(true);
      setResult(null);
      setError("Microphone recording isn't supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size === 0) {
          if (mountedRef.current) {
            setShowResult(true);
            setResult(null);
            setError("No audio was captured. Try speaking closer to the microphone.");
          }
          return;
        }
        await grade(blob);
      };

      recorder.start();
      setIsRecording(true);
      setResult(null);
      setError(null);

      stopTimerRef.current = setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
          if (mountedRef.current) setIsRecording(false);
        }
      }, 4500);
    } catch {
      if (mountedRef.current) {
        setShowResult(true);
        setResult(null);
        setError("Microphone access was denied or unavailable. Allow microphone permission to grade pronunciation.");
      }
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSpeak(sample)}
          className={cn(
            pill,
            isSpeaking ? "bg-ink text-white border-ink" : "bg-white text-ink border-surface-border hover:border-ink/40"
          )}
        >
          <AppIcon name="volume-loud-linear" className="w-4 h-4" />
          <span>{isSpeaking ? "Speaking…" : "Listen"}</span>
        </button>
        {user && (
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isGrading}
            aria-pressed={isRecording}
            className={cn(
              pill,
              "disabled:opacity-50",
              isRecording
                ? "bg-accent-vermilion text-white border-accent-vermilion animate-pulse"
                : "bg-white text-ink border-surface-border hover:border-ink/40"
            )}
          >
            <AppIcon name="microphone-3-linear" className="w-4 h-4" />
            <span>{isRecording ? "Listening…" : "Try saying it"}</span>
          </button>
        )}
      </div>

      {showResult && (isGrading || result || error) && (
        <section className="w-full max-w-lg mt-3 p-4 rounded-2xl bg-white border border-surface-border shadow-xs text-left animate-fade-in">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <AppIcon name="microphone-3-linear" className="w-4 h-4 text-ink-muted" />
              <span className="text-sm font-bold text-ink">Pronunciation</span>
            </div>
            <IconButton
              icon="close"
              label="Close pronunciation result"
              variant="ghost"
              size="sm"
              onClick={() => setShowResult(false)}
            />
          </div>

          {isGrading ? (
            <div className="py-3 text-center text-xs text-ink-muted font-semibold animate-pulse flex items-center justify-center gap-2">
              <AppIcon name="refresh-linear" className="w-4 h-4 animate-spin" />
              <span>Listening back and grading…</span>
            </div>
          ) : error ? (
            <p
              role="alert"
              className="flex items-start gap-2 p-2.5 rounded-xl bg-danger-light border border-danger-border text-xs text-danger-strong"
            >
              <AppIcon name="danger-circle-linear" className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : result ? (
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="px-3 py-1 rounded-full bg-surface-muted border border-surface-border text-ink font-bold text-sm tabular-nums">
                  {result.matchScore}% match
                </span>
                <span className="text-xs font-bold text-ink">{result.verdict}</span>
              </div>
              <p className="text-sm text-ink-secondary mb-2">{result.feedback}</p>
              <p className="p-2.5 rounded-xl bg-canvas border border-surface-border text-xs text-ink">
                <strong>Tip:</strong> {result.phoneticTip}
              </p>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
