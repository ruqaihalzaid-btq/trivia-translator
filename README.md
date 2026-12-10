# Trivia Translator (مترجم المسابقات)

A Next.js quiz that pulls questions from the [Open Trivia Database](https://opentdb.com)
and translates them into Arabic with Claude. The page is right-to-left, and it can show the
English original under each question and answer.

## Setup

The translation needs Claude API access. Either sign in once with the Anthropic CLI
(`ant auth login`), or create `.env.local` with:

```
ANTHROPIC_API_KEY=your-key
```

Then:

```bash
npm install
npm run dev
```

## How it works

- `lib/opentdb.ts` fetches questions. OpenTDB allows about one request every 5 seconds per
  address, so requests are spaced 6.5 seconds apart and retried up to twice if refused. A session
  token stops questions repeating.
- `lib/translate.ts` sends a round of questions to Claude (`claude-opus-5-5`) in one request
  and gets structured JSON back. If the model declines, the API retries on a fallback model.
- `app/api/quiz/route.ts` joins the two and returns English and Arabic side by side.
- `app/Quiz.tsx` is the game.

Questions are from OpenTDB under CC BY-SA 4.0.
