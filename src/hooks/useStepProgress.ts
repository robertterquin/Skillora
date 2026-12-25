"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isStepCompleted, isValidUuid, normalizeStepId } from "@/lib/catalog-data";
import { getSupabase } from "@/lib/supabase";
import { readJSON, writeJSON, STORAGE_KEYS } from "@/lib/storage";

interface UseStepProgressOptions {
  onStepCompleted?: () => void;
}

function dedupeStepIds(ids: string[]): string[] {
  return Array.from(new Set(ids.map(normalizeStepId).filter(Boolean)));
}

export function useStepProgress(
  userId: string | null,
  authReady: boolean,
  { onStepCompleted }: UseStepProgressOptions = {}
) {
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [completedAt, setCompletedAt] = useState<Record<string, string>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  const completedRef = useRef<string[]>([]);
  completedRef.current = completedStepIds;
  const onCompletedRef = useRef(onStepCompleted);
  onCompletedRef.current = onStepCompleted;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const localIds = dedupeStepIds(readJSON<string[]>(STORAGE_KEYS.completedSteps, []));
      let ids = localIds;
      let dates = readJSON<Record<string, string>>(STORAGE_KEYS.stepCompletedAt, {});

      if (userId) {
        try {
          const { data, error } = await getSupabase()
            .from("user_step_completions")
            .select("step_id, completed_at")
            .eq("user_id", userId);
          if (!error && data) {
            const rows = data as { step_id: string; completed_at: string }[];
            if (rows.length > 0) {
              ids = dedupeStepIds(rows.map((row) => row.step_id));
              dates = {
                ...dates,
                ...Object.fromEntries(rows.map((row) => [normalizeStepId(row.step_id), row.completed_at])),
              };
              writeJSON(STORAGE_KEYS.completedSteps, ids);
              writeJSON(STORAGE_KEYS.stepCompletedAt, dates);
            } else if (localIds.length > 0) {
              const validLocal = localIds.filter(isValidUuid);
              if (validLocal.length > 0) {
                const { error: uploadErr } = await getSupabase()
                  .from("user_step_completions")
                  .upsert(
                    validLocal.map((step_id) => ({ user_id: userId, step_id })),
                    { onConflict: "user_id,step_id" }
                  );
                if (uploadErr) console.warn("Could not upload guest step progress:", uploadErr.message);
              }
              writeJSON(STORAGE_KEYS.completedSteps, ids);
            }
          }
        } catch (err) {
          console.error("Failed to fetch step completions", err);
        }
      } else {
        writeJSON(STORAGE_KEYS.completedSteps, ids);
      }

      if (!cancelled) {
        setCompletedStepIds(ids);
        setCompletedAt(dates);
        setIsLoaded(true);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [userId, authReady]);

  const toggleStep = useCallback(
    (stepId: string): boolean => {
      const normId = normalizeStepId(stepId);
      const current = completedRef.current;
      const wasDone = isStepCompleted(stepId, current);

      const next = wasDone
        ? current.filter((id) => normalizeStepId(id) !== normId)
        : dedupeStepIds([...current, normId]);

      completedRef.current = next;
      setCompletedStepIds(next);
      writeJSON(STORAGE_KEYS.completedSteps, next);
      setCompletedAt((prev) => {
        const dates = { ...prev };
        if (wasDone) delete dates[normId];
        else dates[normId] = new Date().toISOString();
        writeJSON(STORAGE_KEYS.stepCompletedAt, dates);
        return dates;
      });

      if (!wasDone) onCompletedRef.current?.();

      if (userId && isValidUuid(normId)) {
        const table = getSupabase().from("user_step_completions");
        const request = wasDone
          ? table.delete().eq("user_id", userId).eq("step_id", normId)
          : table.upsert({ user_id: userId, step_id: normId }, { onConflict: "user_id,step_id" });
        Promise.resolve(request)
          .then(({ error }) => {
            if (error) console.warn("Failed to sync step completion to Supabase:", error.message);
          })
          .catch((err: unknown) => console.error("Failed to sync step completion to Supabase", err));
      }

      return !wasDone;
    },
    [userId]
  );

  const carryOverSteps = useCallback(
    (stepIdMap: Record<string, string>) => {
      const current = completedRef.current;
      const additions = Object.entries(stepIdMap)
        .filter(([oldId]) => isStepCompleted(oldId, current))
        .map(([, newId]) => normalizeStepId(newId));
      if (additions.length === 0) return;

      const next = dedupeStepIds([...current, ...additions]);
      completedRef.current = next;
      setCompletedStepIds(next);
      writeJSON(STORAGE_KEYS.completedSteps, next);
      setCompletedAt((prev) => {
        const dates = { ...prev };
        for (const [oldId, newId] of Object.entries(stepIdMap)) {
          const normNew = normalizeStepId(newId);
          if (additions.includes(normNew)) {
            dates[normNew] = prev[normalizeStepId(oldId)] ?? prev[oldId] ?? new Date().toISOString();
          }
        }
        writeJSON(STORAGE_KEYS.stepCompletedAt, dates);
        return dates;
      });

      if (userId) {
        const rows = additions.filter(isValidUuid).map((step_id) => ({ user_id: userId, step_id }));
        if (rows.length > 0) {
          Promise.resolve(
            getSupabase().from("user_step_completions").upsert(rows, { onConflict: "user_id,step_id" })
          ).then(({ error }) => {
            if (error) console.warn("Could not carry over step progress", error.message);
          });
        }
      }
    },
    [userId]
  );

  return { completedStepIds, completedAt, isLoaded, toggleStep, carryOverSteps };
}
