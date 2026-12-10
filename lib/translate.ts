import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { EnglishQuestion } from "./opentdb";
import type { Side } from "./types";

const client = new Anthropic();

const SYSTEM = `You translate English trivia questions into Modern Standard Arabic for an Arabic-speaking quiz audience.

Translate each question and every one of its answers. Keep the meaning exact, since players must still be able to tell the correct answer from the wrong ones. Use the names Arabic speakers commonly use for people, places, works and brands; when a name has no common Arabic form, transliterate it into Arabic script. Keep numbers, units, dates and formulas accurate, using Western digits. Keep code, chemical symbols and short technical tokens (such as "7.62x39mm" or "Au") as they are. For true/false questions the answers are "صحيح" for True and "خطأ" for False.

Return one item per input question, in the same order, with the same number of wrong answers in the same order.`;

const Item = z.object({
  question: z.string(),
  correct: z.string(),
  incorrect: z.array(z.string()),
});
const Output = z.object({ items: z.array(Item) });

export class TranslationError extends Error {}

export async function translateToArabic(questions: EnglishQuestion[]): Promise<Side[]> {
  const input = questions.map((q, i) => ({
    index: i,
    type: q.type,
    question: q.question,
    correct: q.correct,
    incorrect: q.incorrect,
  }));

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    // If the model declines, the API retries on a suitable fallback model inside the same call.
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Output) },
    system: SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(input) }],
  });

  if (response.stop_reason === "refusal") throw new TranslationError("تعذرت ترجمة هذه المجموعة. جرّب جولة أخرى.");
  if (response.stop_reason === "max_tokens") throw new TranslationError("انقطعت الترجمة قبل اكتمالها. حاول مجددًا.");
  const items = response.parsed_output?.items;
  if (!items || items.length !== questions.length) throw new TranslationError("وصلت الترجمة ناقصة. حاول مجددًا.");
  items.forEach((it, i) => {
    if (it.incorrect.length !== questions[i].incorrect.length) {
      throw new TranslationError("وصلت الترجمة بعدد خاطئ من الإجابات. حاول مجددًا.");
    }
  });
  return items;
}
