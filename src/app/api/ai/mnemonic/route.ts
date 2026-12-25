import { NextRequest, NextResponse } from "next/server";
import { authRequired, chargeFallback, getRequestAuth } from "@/lib/server-auth";
import { createChatCompletion } from "@/lib/openai";
import { invokeEdgeFunction } from "@/lib/supabase";
import { buildMnemonicMessages } from "../../../../../supabase/functions/_shared/coaching";

export async function POST(req: NextRequest) {
  try {
    const auth = await getRequestAuth(req);
    if (!auth) return authRequired("Sign in to get a memory aid.");
    const { skillTitle, stepTitle, stepInstructions } = await req.json();

    if (!stepTitle || typeof stepTitle !== "string") {
      return NextResponse.json({ error: "Step title is required" }, { status: 400 });
    }

    const edgeRes = await invokeEdgeFunction(
      "mnemonic",
      {
        skillTitle,
        stepTitle,
        stepInstructions,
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
      messages: buildMnemonicMessages({ skillTitle, stepTitle, stepInstructions }),
      response_format: { type: "json_object" },
      temperature: 0.8,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: "Failed to generate mnemonic" }, { status: 500 });
    }

    return NextResponse.json(JSON.parse(content));
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to generate mnemonic";
    console.error("OpenAI Mnemonic error:", errorMsg);
    return NextResponse.json({ error: "Failed to generate memory aid." }, { status: 500 });
  }
}
