# Trivia Translator (مترجم المسابقات)

A Next.js quiz in Arabic with two sources of questions:

- **Open Trivia Database:** real questions from [OpenTDB](https://opentdb.com), translated into
  Arabic with Claude. Without a Claude key they play in English.
- **AI mode:** the player types any topic and taps "Quiz me" (اختبرني). A free model on
  [OpenRouter](https://openrouter.ai) writes 5 questions about it in Arabic and English.
  This option is greyed out until an OpenRouter key is set.

The page is right-to-left, and it can show the English original under each question and answer.

It is in 3D: a [three.js](https://threejs.org) field of glazed 8-point star tiles floats behind the
page (`app/Scene3D.tsx`). The tiles swirl while questions load, flash green and jump on a right
answer, shudder red on a wrong one, and burst in saffron at the final score. The question card
turns in space between questions. Motion calms down when the system asks for reduced motion, and
the quiz works the same without WebGL.

## Setup

Both keys are optional. Put them in `.env.local` locally, or in the Vercel project's
environment variables (then redeploy):

```
ANTHROPIC_API_KEY=your-claude-key        # translates OpenTDB questions into Arabic
OPENROUTER_API_KEY=your-openrouter-key   # turns on AI mode
OPENROUTER_MODEL=meta/muse-ember-1.1:free   # optional: any OpenRouter model id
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
- `lib/generate.ts` sends the topic to OpenRouter with hidden instructions (5 questions, one
  right and three wrong answers each, English and Arabic, JSON only). If the reply isn't clean
  JSON it still tries to read it: it strips markdown and chatter, repairs small slips, and keeps
  the complete questions from a reply that was cut off. If that fails, the page shows its error
  screen with the status code.
- `app/api/quiz/route.ts` returns English and Arabic side by side from either source.
- `app/Quiz.tsx` is the game.

Questions are from OpenTDB under CC BY-SA 4.0.
