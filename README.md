# Trivia Translator (مترجم المسابقات)

A Next.js quiz in Arabic with two sources of questions:

- **Open Trivia Database:** real questions from [OpenTDB](https://opentdb.com), translated into
  Arabic with Claude. Without a Claude key they play in English.
- **AI questions:** new questions written in Arabic and English by a model on
  [OpenRouter](https://openrouter.ai). This option is greyed out until an OpenRouter key is set.

The page is right-to-left, and it can show the English original under each question and answer.

## Setup

Both keys are optional. Put them in `.env.local` locally, or in the Vercel project's
environment variables (then redeploy):

```
ANTHROPIC_API_KEY=your-claude-key        # translates OpenTDB questions into Arabic
OPENROUTER_API_KEY=your-openrouter-key   # turns on AI questions
OPENROUTER_MODEL=anthropic/claude-opus-5.5   # optional: any OpenRouter model id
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
- `lib/generate.ts` asks OpenRouter for a round of questions in both languages, as structured
  JSON, and checks the result.
- `app/api/quiz/route.ts` returns English and Arabic side by side from either source.
- `app/Quiz.tsx` is the game.

Questions are from OpenTDB under CC BY-SA 4.0.
