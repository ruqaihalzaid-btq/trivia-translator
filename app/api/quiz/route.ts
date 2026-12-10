import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import { fetchQuestions, OpenTDBError } from "@/lib/opentdb";
import { translateToArabic, TranslationError } from "@/lib/translate";
import type { QuizQuestion } from "@/lib/types";

export const maxDuration = 60;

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

  try {
    const english = await fetchQuestions({ amount, category, difficulty });
    const arabic = await translateToArabic(english);
    const questions: QuizQuestion[] = english.map((q, i) => ({
      category: q.category,
      difficulty: q.difficulty,
      type: q.type,
      en: { question: q.question, correct: q.correct, incorrect: q.incorrect },
      ar: arabic[i],
    }));
    return Response.json({ questions });
  } catch (err) {
    if (err instanceof OpenTDBError) return Response.json({ error: err.message }, { status: err.status });
    if (err instanceof TranslationError) return Response.json({ error: err.message }, { status: 502 });
    if (err instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: "مفتاح Claude API مفقود أو غير صالح. أضف ANTHROPIC_API_KEY إلى إعدادات الخادم." }, { status: 500 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "خدمة الترجمة مشغولة. حاول بعد لحظات." }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error(err);
      return Response.json({ error: "حدث خطأ في خدمة الترجمة. حاول مجددًا." }, { status: 502 });
    }
    if (err instanceof Error && /credentials|apiKey|API key/i.test(err.message)) {
      return Response.json({ error: "مفتاح Claude API مفقود. أضف ANTHROPIC_API_KEY إلى إعدادات الخادم." }, { status: 500 });
    }
    console.error(err);
    return Response.json({ error: "حدث خطأ أثناء تحضير المسابقة." }, { status: 500 });
  }
}
