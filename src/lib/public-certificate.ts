import { cache } from "react";
import { createAdminClient } from "@/lib/supabase";
import { isValidUuid } from "@/lib/catalog-data";
import { credentialId } from "@/lib/credential";
import { Skill } from "@/types/database";

export interface PublicCertificate {
  name: string;
  skill: Skill;
  certifiedAt: string;
  credentialId: string;
}

export const getPublicCertificate = cache(async (token: string): Promise<PublicCertificate | null> => {
  if (!isValidUuid(token)) return null;

  try {
    const admin = createAdminClient();

    const { data: cert } = await admin
      .from("user_certifications")
      .select("user_id, skill_id, certified_at, is_public")
      .eq("share_token", token)
      .maybeSingle();
    if (!cert || !cert.is_public) return null;

    const [{ data: skill }, { data: profile }] = await Promise.all([
      admin
        .from("skills")
        .select("id, category_id, title, slug, summary, difficulty, estimated_hours, time_commitment_label, is_featured")
        .eq("id", cert.skill_id)
        .maybeSingle(),
      admin.from("profiles").select("full_name").eq("id", cert.user_id).maybeSingle(),
    ]);
    if (!skill) return null;

    return {
      name: (profile?.full_name || "").trim() || "A Skillora learner",
      skill: skill as Skill,
      certifiedAt: cert.certified_at,
      credentialId: credentialId(token),
    };
  } catch (err) {
    console.error("Failed to fetch public certificate:", err);
    return null;
  }
});
