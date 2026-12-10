import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import { generateFromTopic, GenerationError, MAX_TOPIC } from "@/lib/generate";
import { fetchQuestions, OpenTDBError } from "@/lib/opentdb";
import { translateToArabic, TranslationError } from "@/lib/translate";
import type { QuizQuestion, Side } from "@/lib/types";

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const category = Number(sp.get("category")) || undefined;
  const difficulty = sp.get("difficulty") ?? "";
  const amount = Math.min(20, Math.max(1, Number(sp.get("amount")) || 10));

  if (category && !CATEGORIES.some((c) => c.id === category)) {
    return Response.json({ error: "موضوع غير معروف." }, { status: 400 });
  }
  if (difficulty && !["easy", "medium", "hard"].includes(difficulty)) {
    return Response.json({ error: "مستوى غير معروف." }, { status: 400 });
  }

  // AI mode: 5 questions about the player's own topic, written by OpenRouter in English and Arabic.
  if (sp.get("source") === "ai") {
    const topic = (sp.get("topic") ?? "").trim();
    if (!topic) return Response.json({ error: "اكتب موضوعًا أولًا." }, { status: 400 });
    if (topic.length > MAX_TOPIC) {
      return Response.json({ error: `الموضوع طويل جدًا، اكتبه في ${MAX_TOPIC} حرفًا أو أقل.` }, { status: 400 });
    }
    try {
      return Response.json(await generateFromTopic(topic));
    } catch (err) {
      if (err instanceof GenerationError) return Response.json({ error: err.message }, { status: err.status });
      console.error(err);
      return Response.json({ error: "حدث خطأ أثناء كتابة الأسئلة. حاول مرة أخرى." }, { status: 500 });
    }
  }

  let english;
  try {
    english = await fetchQuestions({ amount, category, difficulty });
  } catch (err) {
    if (err instanceof OpenTDBError) return Response.json({ error: err.message }, { status: err.status });
    console.error(err);
    return Response.json({ error: "حدث خطأ أثناء جلب الأسئلة." }, { status: 502 });
  }

  const toQuiz = (arabic: Side[] | null): QuizQuestion[] =>
    english.map((q, i) => {
      const en = { question: q.question, correct: q.correct, incorrect: q.incorrect };
      return { category: q.category, difficulty: q.difficulty, type: q.type, en, ar: arabic ? arabic[i] : en };
    });

  try {
    const arabic = await translateToArabic(english);
    return Response.json({ questions: toQuiz(arabic), translated: true });
  } catch (err) {
    // No Claude key set (or it was rejected): play the round in English instead of failing.
    if (isMissingCredentials(err)) {
      return Response.json({ questions: toQuiz(null), translated: false });
    }
    if (err instanceof TranslationError) return Response.json({ error: err.message }, { status: 502 });
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "خدمة الترجمة مشغولة. حاول بعد لحظات." }, { status: 429 });
    }
    console.error(err);
    return Response.json({ error: "حدث خطأ في خدمة الترجمة. حاول مجددًا." }, { status: 502 });
  }
}

function isMissingCredentials(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError) return true;
  if (err instanceof Anthropic.APIError) return false;
  return err instanceof Error && /credentials|apiKey|API key|auth/i.test(err.message);
}
