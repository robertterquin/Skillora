import { NextRequest, NextResponse } from "next/server";
import { authRequired, chargeFallback, getRequestAuth } from "@/lib/server-auth";
import { createChatCompletion } from "@/lib/openai";
import { invokeEdgeFunction } from "@/lib/supabase";
import { buildCoachMessages } from "../../../../../supabase/functions/_shared/coaching";

export async function POST(req: NextRequest) {
  try {
    const auth = await getRequestAuth(req);
    if (!auth) return authRequired("Sign in to ask the coach.");
    const { skillTitle, stepTitle, stepInstructions, userQuestion, learnerNote } = await req.json();
    const note = typeof learnerNote === "string" ? learnerNote.trim().slice(0, 2000) : "";

    if (!userQuestion || typeof userQuestion !== "string") {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const edgeRes = await invokeEdgeFunction(
      "coach",
      {
        skillTitle,
        stepTitle,
        stepInstructions,
        userQuestion,
        learnerNote: note || undefined,
      },
      auth.token
    );
    if (edgeRes.fromEdgeFunction && edgeRes.data) {
      return NextResponse.json(edgeRes.data);
    }
    const limited = await chargeFallback(edgeRes.status, auth.user.id);
    if (limited) return limited;

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "OpenAI API key is not configured" }, { status: 500 });
    }

    const response = await createChatCompletion({
      messages: buildCoachMessages({
        skillTitle,
        stepTitle,
        stepInstructions,
        userQuestion,
        learnerNote: note,
      }),
      response_format: { type: "json_object" },
      temperature: 0.6,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: "Failed to generate coaching advice" }, { status: 500 });
    }

    return NextResponse.json(JSON.parse(content));
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to coach technique";
    console.error("OpenAI Coach error:", errorMsg);
    return NextResponse.json({ error: "Failed to generate coaching advice." }, { status: 500 });
  }
}
