export interface CoachPromptInput {
  skillTitle?: string;
  stepTitle?: string;
  stepInstructions?: string;
  userQuestion: string;
  learnerNote?: string;
}

export interface MnemonicPromptInput {
  skillTitle?: string;
  stepTitle: string;
  stepInstructions?: string;
}

export interface ExamPromptInput {
  skillTitle: string;
  skillSummary?: string;
  steps?: Array<{ title?: string; instructions?: string }>;
}

const CODING_RE =
  /\b(code|coding|software|developer|programming|python|javascript|typescript|react|html|css|frontend|backend|web|git|terminal|api|sql|database|functions?|debug|component|calculator|app|scripting)\b/;
const LANGUAGE_RE =
  /\b(cyrillic|language|alphabet|script|russian|japanese|spanish|french|german|chinese|mandarin|hangul|korean|arabic|kana|vocab|grammar|phonetic|pronunciation|glyph)\b/;
const COFFEE_RE = /\b(espresso|coffee|dialing|extraction|barista|latte|pour-over|grinder)\b/;
const KNIFE_RE = /\b(knife|sharpen|whetstone|blade|burr|apex|grit|water stone)\b/;

export function buildCoachMessages(
  input: CoachPromptInput
): { role: "system" | "user"; content: string }[] {
  const note = typeof input.learnerNote === "string" ? input.learnerNote.trim().slice(0, 2000) : "";
  const textToScan = `${input.skillTitle || ""} ${input.stepTitle || ""} ${input.stepInstructions || ""}`.toLowerCase();

  let roleSpecialty = "deliberate practice, motor mechanics, and skill acquisition diagnostics.";
  let diagnosisGuide = "1-2 sentence crisp breakdown of why they are experiencing this hurdle.";
  let cueGuide = "One memorable tactile sensation or anchor to lock in right now.";
  let drillGuide = "A 3-minute physical or mental drill to fix the issue.";

  if (CODING_RE.test(textToScan)) {
    roleSpecialty =
      "software engineering pedagogy, clean code patterns, cognitive debugging models, and computer science fundamentals. Never talk about wrists, elbows, or physical body angles.";
    diagnosisGuide =
      "1-2 sentence crisp breakdown of the syntax error, logic flow flaw, edge case, or conceptual misconception.";
    cueGuide =
      "One memorable code pattern, mental model, or syntax rule to anchor into memory (e.g. key invariant, indentation rule, or function contract).";
    drillGuide = "A 3-minute hands-on code writing, edge-case testing, or debugging exercise in their editor.";
  } else if (LANGUAGE_RE.test(textToScan)) {
    roleSpecialty =
      "linguistic phonetics, mouth/tongue articulation, script recognition, and second-language acquisition.";
    diagnosisGuide =
      "1-2 sentence crisp breakdown of why the tongue/mouth shape or phonetic recall is stumbling.";
    cueGuide = "One memorable mouth shape, vocal tract placement, or phonetic anchor.";
    drillGuide = "A 3-minute vocalization or rapid flash-recall pronunciation drill.";
  } else if (COFFEE_RE.test(textToScan)) {
    roleSpecialty = "espresso extraction theory, puck preparation mechanics, and sensory dialectics.";
    diagnosisGuide =
      "1-2 sentence crisp breakdown of the extraction flaw (channeling, under-extraction, over-extraction).";
    cueGuide =
      "One tactile puck prep or sensory balance anchor (e.g. resistance feel, golden flow stripe, crema density).";
    drillGuide = "A 3-minute puck distribution or dial calibration drill.";
  } else if (KNIFE_RE.test(textToScan)) {
    roleSpecialty = "edge geometry, 15-degree water stone mechanics, and tactile burr apex formation.";
    diagnosisGuide = "1-2 sentence crisp breakdown of angle instability or uneven burr generation.";
    cueGuide = "One tactile feedback sensation along the fingertips resting on the blade face.";
    drillGuide = "A 3-minute muscle memory stroke pass drill on the stone.";
  }

  const systemPrompt = `You are the master technique coach for Skillora.
You specialize in ${roleSpecialty}
Keep your answer concise, empathetic, and actionable.
Avoid long essays. Max 3 short paragraphs.

Format your response as STRICT JSON:
{
  "diagnosis": "${diagnosisGuide}",
  "muscleMemoryCue": "${cueGuide}",
  "actionableDrill": "${drillGuide}"
}`;

  const userPrompt = `Discipline: ${input.skillTitle || "General Practice"}
Current Step: ${input.stepTitle || ""}
Step Context: ${input.stepInstructions || ""}

Learner's Problem / Question:
"${input.userQuestion}"${
    note
      ? `

The learner's own notes from practising this step (use them to make the advice specific):
"${note}"`
      : ""
  }`;

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}

export function buildMnemonicMessages(
  input: MnemonicPromptInput
): { role: "system" | "user"; content: string }[] {
  const textToScan = `${input.skillTitle || ""} ${input.stepTitle || ""} ${input.stepInstructions || ""}`.toLowerCase();
  const isCoding = CODING_RE.test(textToScan);

  const systemPrompt = isCoding
    ? `You are a computer science pedagogy grandmaster and memory architect for Skillora.
Create a vivid, intuitive mental model and memorable rule of thumb for this programming concept (e.g. Python, data structures, functions, control flow).
Help the programmer build an unshakeable intuition for the syntax, data flow, or algorithm.

Return JSON:
{
  "visualMnemonic": "A vivid 1-2 sentence architectural mental model or intuitive data flow picture.",
  "physicalAnchor": "A crisp conceptual or syntax anchor to instantly recall how this works in code (e.g. inputs on left, outputs on right, indentation blocks).",
  "ruleOfThumb": "A catchy 1-liner rule of thumb (max 8 words)."
}`
    : `You are a memory grandmaster and cognitive coach for Skillora.
Create a vivid, visceral mental model or physical mnemonic to help the learner lock this technique into long-term muscle memory.
Make it striking, visual, and impossible to forget.

Return JSON:
{
  "visualMnemonic": "A vivid 1-2 sentence visual mental image (e.g. visualizing a creature, physical mechanism, or color contrast).",
  "physicalAnchor": "A tactile feeling or physical sensation to ground the concept in their body.",
  "ruleOfThumb": "A 1-liner rhyme or catchy rule of thumb (max 8 words)."
}`;

  const userPrompt = `Discipline: ${input.skillTitle || "Deliberate Practice"}
Step: ${input.stepTitle}
Instructions: ${input.stepInstructions || ""}`;

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
}

export function buildGuildExamMessages(
  input: ExamPromptInput
): { role: "system" | "user"; content: string }[] {
  const stepsList = Array.isArray(input.steps)
    ? input.steps
        .map((s, idx) => `Step ${idx + 1} (${s?.title || "Drill"}): ${s?.instructions || ""}`)
        .join("\n")
    : "";

  const prompt = `You are Archimedes, the expert instructor at Skillora.
A learner has completed all practice drills for the skill: "${input.skillTitle}".
Summary of Skill: "${input.skillSummary || ""}"
Curriculum Steps:
${stepsList}

Construct an official 3-question Diagnostic Skill Certification Assessment for this discipline.

CRITICAL ASSESSMENT RULES:
1. NEVER ask superficial trivia, history, or generic multiple-choice definitions.
2. Ask REAL-WORLD PRACTICAL SCENARIOS, DIAGNOSTICS, AND REAL PROBLEM-SOLVING appropriate to the discipline (for software/tech, test debugging and code reasoning; for tactile/physical crafts, test sensory cues and mechanics).
3. Generate EXACTLY 3 questions. Each question must have 4 options (A, B, C, D) with exactly ONE correct answer and detailed rationales for each option.
4. Output STRICT JSON matching this schema:
{
  "examTitle": "Official Skill Certification Assessment",
  "craftTitle": "${input.skillTitle}",
  "craftHonorific": "e.g. Certified Barista, Artisan Baker, Fingerstyle Guitarist, Python Practitioner",
  "passingScore": 2,
  "questions": [
    {
      "id": "q1",
      "questionNumber": 1,
      "scenario": "A 2-3 sentence practical problem, error symptom, or troubleshooting situation.",
      "practicalCue": "DIAGNOSIS // PRACTICAL OBSERVATION",
      "options": [
        { "id": "A", "text": "...", "isCorrect": false, "rationale": "..." },
        { "id": "B", "text": "...", "isCorrect": true, "rationale": "..." },
        { "id": "C", "text": "...", "isCorrect": false, "rationale": "..." },
        { "id": "D", "text": "...", "isCorrect": false, "rationale": "..." }
      ]
    }
  ]
}`;

  return [
    {
      role: "system",
      content: "You are Archimedes, the expert instructor at Skillora. Respond only with valid JSON.",
    },
    { role: "user", content: prompt },
  ];
}
