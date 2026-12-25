import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Skill } from "@/types/database";
import { isValidUuid, normalizeCategoryId, normalizeStepId } from "@/lib/catalog-data";

const FALLBACK_CATEGORY = "33333333-3333-3333-3333-333333333333";
const VALID_DIFFICULTIES = new Set(["beginner", "intermediate", "advanced", "all-levels"]);
const VALID_RESOURCE_TYPES = new Set(["video", "interactive", "article", "book", "tool", "course"]);
const REORDER_STEP_OFFSET = 10000;

export async function writeOwnedSkill(
  admin: SupabaseClient,
  skill: Skill,
  skillId: string,
  ownerId: string,
  { replaceSteps }: { replaceSteps: boolean }
): Promise<{ error?: string }> {
  const cleanTitle = typeof skill.title === "string" ? skill.title.trim() : "";
  if (!cleanTitle) return { error: "Skill title is required" };

  let categoryId = normalizeCategoryId(skill.category_id);
  const { data: category } = await admin.from("categories").select("id").eq("id", categoryId).maybeSingle();
  if (!category) categoryId = FALLBACK_CATEGORY;

  const slugBase = (typeof skill.slug === "string" && skill.slug.trim() ? skill.slug : cleanTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const difficulty = VALID_DIFFICULTIES.has(skill.difficulty) ? skill.difficulty : "beginner";

  const { error: skillError } = await admin.from("skills").upsert(
    {
      id: skillId,
      owner_id: ownerId,
      category_id: categoryId,
      title: cleanTitle.slice(0, 200),
      slug: `${(slugBase || "skill").slice(0, 80)}-${skillId.slice(0, 8)}`,
      summary: String(skill.summary || "").slice(0, 2000),
      difficulty,
      estimated_hours: Math.min(500, Math.max(0.25, Number(skill.estimated_hours) || 2.0)),
      time_commitment_label: String(skill.time_commitment_label || "20 mins/day").slice(0, 100),
      is_featured: false,
    },
    { onConflict: "id" }
  );
  if (skillError) return { error: skillError.message };

  const rawSteps = Array.isArray(skill.steps) ? skill.steps.slice(0, 12) : [];

  const candidateStepIds = Array.from(
    new Set(
      rawSteps
        .map((st) => (st?.id ? normalizeStepId(String(st.id)) : ""))
        .filter((id) => isValidUuid(id))
    )
  );

  const foreignStepIds = new Set<string>();
  if (candidateStepIds.length > 0) {
    const { data: existingCollisions, error: collisionErr } = await admin
      .from("skill_steps")
      .select("id, skill_id")
      .in("id", candidateStepIds);
    if (collisionErr) return { error: collisionErr.message };
    for (const row of existingCollisions ?? []) {
      if (row.skill_id !== skillId) foreignStepIds.add(row.id);
    }
  }

  const usedStepIds = new Set<string>();
  const steps = rawSteps.map((st, idx) => {
    const rawId = st?.id ? normalizeStepId(String(st.id)) : "";
    const canKeepId = isValidUuid(rawId) && !foreignStepIds.has(rawId) && !usedStepIds.has(rawId);
    const id = canKeepId ? rawId : crypto.randomUUID();
    usedStepIds.add(id);
    return {
      id,
      skill_id: skillId,
      step_number: idx + 1,
      title: String(st?.title || `Step ${idx + 1}`).trim().slice(0, 200) || `Step ${idx + 1}`,
      instructions: String(st?.instructions || "").slice(0, 4000),
      estimated_minutes: Math.min(60, Math.max(5, Math.round(Number(st?.estimated_minutes) || 20))),
    };
  });

  if (replaceSteps) {
    const { data: currentSteps, error: fetchErr } = await admin
      .from("skill_steps")
      .select("id")
      .eq("skill_id", skillId);
    if (fetchErr) return { error: fetchErr.message };

    const existingIds = new Set((currentSteps ?? []).map((s: { id: string }) => s.id));
    const keepIds = new Set(steps.map((s) => s.id));
    const removedIds = Array.from(existingIds).filter((id) => !keepIds.has(id));

    if (removedIds.length > 0) {
      const { error: deleteErr } = await admin
        .from("skill_steps")
        .delete()
        .eq("skill_id", skillId)
        .in("id", removedIds);
      if (deleteErr) return { error: deleteErr.message };
    }

    const keptExisting = steps
      .filter((s) => existingIds.has(s.id))
      .map((s, idx) => ({ ...s, step_number: REORDER_STEP_OFFSET + idx }));

    if (keptExisting.length > 0) {
      const { error: shiftErr } = await admin
        .from("skill_steps")
        .upsert(keptExisting, { onConflict: "id" });
      if (shiftErr) return { error: shiftErr.message };
    }
  }

  if (steps.length > 0) {
    const { error } = await admin.from("skill_steps").upsert(steps, { onConflict: "id" });
    if (error) return { error: error.message };
  }

  const ownedStepIds = new Set(steps.map((s) => s.id));
  const candidateResourceIds = Array.from(
    new Set(
      rawSteps
        .flatMap((st) => (Array.isArray(st?.resources) ? st.resources.slice(0, 10) : []))
        .map((r) => (r?.id ? String(r.id) : ""))
        .filter((id) => isValidUuid(id))
    )
  );

  const foreignResourceIds = new Set<string>();
  if (candidateResourceIds.length > 0) {
    const { data: resCollisions } = await admin
      .from("learning_resources")
      .select("id, step_id")
      .in("id", candidateResourceIds);
    for (const row of resCollisions ?? []) {
      if (!ownedStepIds.has(row.step_id)) foreignResourceIds.add(row.id);
    }
  }

  const usedResourceIds = new Set<string>();
  const resources = rawSteps
    .flatMap((st, idx) =>
      (Array.isArray(st?.resources) ? st.resources.slice(0, 10) : []).map((r) => {
        const rawId = r?.id ? String(r.id) : "";
        const canKeepId = isValidUuid(rawId) && !foreignResourceIds.has(rawId) && !usedResourceIds.has(rawId);
        const id = canKeepId ? rawId : crypto.randomUUID();
        usedResourceIds.add(id);
        const rType = VALID_RESOURCE_TYPES.has(String(r?.resource_type)) ? String(r.resource_type) : "video";
        return {
          id,
          step_id: steps[idx].id,
          platform_name: String(r?.platform_name || "Online tutorial").slice(0, 200),
          url: String(r?.url || "").trim().slice(0, 2000),
          resource_type: rType,
          is_free: r?.is_free !== false,
        };
      })
    )
    .filter((r) => /^https?:\/\//i.test(r.url));

  if (resources.length > 0) {
    const { error } = await admin.from("learning_resources").upsert(resources, { onConflict: "id" });
    if (error) console.warn("learning_resources upsert note:", error.message);
  }

  return {};
}
