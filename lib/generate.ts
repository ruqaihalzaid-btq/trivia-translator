import "server-only";
import { z } from "zod";
import { CATEGORIES } from "./categories";
import type { QuizQuestion } from "./types";

// Any OpenRouter model id works here; set OPENROUTER_MODEL to change it.
const DEFAULT_MODEL = "anthropic/claude-opus-5.5";

export class GenerationError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

export const aiAvailable = () => Boolean(process.env.OPENROUTER_API_KEY);

const CATEGORY_NAMES = CATEGORIES.map((c) => c.en) as unknown as [string, ...string[]];

const Side = z.object({
  question: z.string().min(1),
  correct: z.string().min(1),
  incorrect: z.array(z.string().min(1)).length(3),
});
const Output = z.object({
  questions: z.array(
    z.object({
      category: z.enum(CATEGORY_NAMES),
      difficulty: z.enum(["easy", "medium", "hard"]),
      en: Side,
      ar: Side,
    }),
  ),
});

// JSON Schema for OpenRouter's structured output; mirrors Output above.
const sideSchema = {
  type: "object",
  additionalProperties: false,
  required: ["question", "correct", "incorrect"],
  properties: {
    question: { type: "string" },
    correct: { type: "string" },
    incorrect: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 },
  },
};
const outputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["category", "difficulty", "en", "ar"],
        properties: {
          category: { type: "string", enum: CATEGORY_NAMES },
          difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
          en: sideSchema,
          ar: sideSchema,
        },
      },
    },
  },
};

const SYSTEM = `You write multiple-choice trivia questions for a bilingual quiz, in English and in Modern Standard Arabic.

Every question has exactly one correct answer and three wrong answers that are plausible but clearly wrong to someone who knows the subject. Only use facts that are well established and not likely to change; avoid "current" record holders, recent events, and anything you are unsure of. Keep questions short and unambiguous, and make each one about a different fact.

Write each question twice: "en" in English and "ar" in Modern Standard Arabic. The Arabic must say the same thing, with its answers in the same order as the English ones. Use the names Arabic speakers commonly use for people, places and works, and Western digits for numbers.`;

export async function generateQuestions(opts: {
  amount: number;
  category?: number;
  difficulty?: string;
}): Promise<QuizQuestion[]> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new GenerationError("أسئلة الذكاء الاصطناعي غير مفعّلة: أضف OPENROUTER_API_KEY إلى إعدادات الخادم.", 503);

  const topic = CATEGORIES.find((c) => c.id === opts.category)?.en;
  const ask = [
    `Write ${opts.amount} trivia questions.`,
    topic ? `Topic: "${topic}". Set every question's category to "${topic}".` : "Mix topics, and set each question's category to the best fit from the allowed list.",
    opts.difficulty ? `Difficulty: ${opts.difficulty}.` : "Mix easy, medium and hard questions.",
    // A random angle keeps consecutive rounds from repeating the same questions.
    `For variety, lean towards this angle where it fits: ${ANGLES[Math.floor(Math.random() * ANGLES.length)]}.`,
  ].join("\n");

  let res: Response;
  try {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Trivia Translator",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: ask },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "trivia_round", strict: true, schema: outputSchema },
        },
        max_tokens: 8000,
        // Trivia writing needs little deliberation; low effort keeps rounds quick.
        reasoning: { effort: "low" },
      }),
      cache: "no-store",
    });
  } catch {
    throw new GenerationError("تعذر الاتصال بخدمة OpenRouter. حاول مجددًا.");
  }

  if (res.status === 401 || res.status === 403) {
    throw new GenerationError("مفتاح OpenRouter غير صالح. تحقق من OPENROUTER_API_KEY.", 503);
  }
  if (res.status === 402) throw new GenerationError("رصيد OpenRouter غير كافٍ لتوليد الأسئلة.", 402);
  if (res.status === 429) throw new GenerationError("خدمة OpenRouter مشغولة. حاول بعد لحظات.", 429);
  if (!res.ok) {
    console.error("OpenRouter error", res.status, await res.text().catch(() => ""));
    throw new GenerationError("حدث خطأ في خدمة OpenRouter. حاول مجددًا.");
  }

  const body = (await res.json()) as {
    choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new GenerationError("لم تُرجع خدمة OpenRouter أي أسئلة. حاول مجددًا.");

  let parsed;
  try {
    parsed = Output.parse(JSON.parse(content));
  } catch {
    throw new GenerationError("وصلت الأسئلة بصيغة غير صحيحة. حاول مجددًا.");
  }
  if (parsed.questions.length === 0) throw new GenerationError("لم تُرجع خدمة OpenRouter أي أسئلة. حاول مجددًا.");

  return parsed.questions.slice(0, opts.amount).map((q) => ({
    category: q.category,
    difficulty: q.difficulty,
    type: "multiple" as const,
    en: q.en,
    ar: q.ar,
  }));
}

const ANGLES = [
  "firsts and origins",
  "numbers and measurements",
  "people and who did what",
  "places and where things are",
  "words, names and their meanings",
  "how things work",
  "surprising but true facts",
  "famous works and their creators",
];
