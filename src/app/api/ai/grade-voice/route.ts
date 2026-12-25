import { NextRequest, NextResponse } from "next/server";
import { authRequired, chargeFallback, getRequestAuth } from "@/lib/server-auth";
import { openai, createChatCompletion } from "@/lib/openai";
import { normalizeSupabaseUrl } from "@/lib/supabase";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const ISO_LANG_RE = /^[a-z]{2}$/i;

export async function POST(req: NextRequest) {
  try {
    const auth = await getRequestAuth(req);
    if (!auth) return authRequired();
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const expectedText = ((formData.get("expectedText") as string) || "").trim().slice(0, 500);
    const rawLang = ((formData.get("language") as string) || "").trim().toLowerCase();
    const language = ISO_LANG_RE.test(rawLang) ? rawLang : undefined;

    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json({ error: "Please record your voice first." }, { status: 400 });
    }
    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Audio clip is too large (max 10 MB)." }, { status: 413 });
    }
    if (!expectedText) {
      return NextResponse.json({ error: "Target phrase is required." }, { status: 400 });
    }

    const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    let edgeStatus: number | undefined;
    if (rawSupabaseUrl && anonKey) {
      try {
        const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);
        const edgeForm = new FormData();
        edgeForm.append("audio", audioFile);
        edgeForm.append("expectedText", expectedText);
        if (language) edgeForm.append("language", language);
        edgeForm.append("action", "grade-voice");

        const edgeRes = await fetch(`${supabaseUrl}/functions/v1/ai?action=grade-voice`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${auth.token}`,
            apikey: anonKey,
          },
          body: edgeForm,
        });

        if (edgeRes.ok) {
          const edgeData = await edgeRes.json();
          return NextResponse.json(edgeData);
        }
        edgeStatus = edgeRes.status;
        if (edgeRes.status === 400 || edgeRes.status === 413 || edgeRes.status === 422) {
          const errBody = await edgeRes.json().catch(() => ({}));
          return NextResponse.json(
            { error: errBody.error || "Couldn't process audio recording." },
            { status: edgeRes.status }
          );
        }
      } catch {
      }
    }

    const limited = await chargeFallback(edgeStatus, auth.user.id);
    if (limited) return limited;

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "OpenAI API key is not configured" }, { status: 500 });
    }

    let transcribedText = "";
    try {
      const transcription = await openai.audio.transcriptions.create({
        file: audioFile,
        model: "whisper-1",
        language,
      });
      transcribedText = transcription.text.trim();
    } catch (whisperErr) {
      console.warn("Whisper transcription error:", whisperErr);
      return NextResponse.json(
        { error: "Couldn't transcribe that recording. Try speaking clearly in a quieter spot." },
        { status: 422 }
      );
    }

    if (!transcribedText) {
      return NextResponse.json(
        { error: "No speech detected in the recording. Please try saying it again." },
        { status: 422 }
      );
    }

    const gradingPrompt = `You are a native phonetics and pronunciation evaluator for language learners in Skillora.
Expected phrase / letters: "${expectedText}"
Learner's spoken audio transcription: "${transcribedText}"

Evaluate the pronunciation and accuracy honestly based on what was actually heard.
Respond with JSON matching this schema:
{
  "transcribedText": ${JSON.stringify(transcribedText)},
  "matchScore": 0-100 integer,
  "verdict": "Mastered" | "Near Native" | "Practicing",
  "feedback": "1 sentence pointing out what was heard and how close it was.",
  "phoneticTip": "1 practical mouth/tongue/vowel placement tip for improvement."
}`;

    const completion = await createChatCompletion({
      messages: [
        {
          role: "system",
          content: "You are an expert linguistic speech grader. You respond ONLY with valid JSON.",
        },
        { role: "user", content: gradingPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: "Couldn't grade pronunciation. Please try again." }, { status: 500 });
    }

    return NextResponse.json(JSON.parse(content));
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to grade voice pronunciation";
    console.error("OpenAI Grade Voice error:", errorMsg);
    return NextResponse.json({ error: "Failed to grade voice pronunciation." }, { status: 500 });
  }
}
