# Supabase Edge Functions

Every Edge Function the app uses lives in this folder, one folder per function. Each is deployed under its folder name, and the app calls it with `supabase.functions.invoke('<name>')`.

| Function | What it does | Called from | Secrets |
| --- | --- | --- | --- |
| [`generate-questions`](generate-questions/index.ts) | Turns text or images from an uploaded file into study set cards with Gemini. Requests for more than 20 questions arrive in batches. | [`Frontend/src/lib/generateQuestions.js`](../../Frontend/src/lib/generateQuestions.js) | `GEMINI_API_KEY`, optional `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` |
| [`grade-answers`](grade-answers/index.ts) | In the practice quiz, asks Gemini whether typed short answers that failed the spelling check mean the same as the answer key. | [`Frontend/src/lib/gradeAnswers.js`](../../Frontend/src/lib/gradeAnswers.js) | `GEMINI_API_KEY`, optional `GEMINI_MODEL` |
| [`study-tips`](study-tips/index.ts) | Writes study tips from an attempt's missed questions. | [`Frontend/src/QuizResults-Page/results.jsx`](../../Frontend/src/QuizResults-Page/results.jsx) | `GEMINI_API_KEY` |

All three need JWT verification turned on (set in [`../config.toml`](../config.toml)), so only signed-in users can spend the Gemini quota.

## Deploying

**Supabase Dashboard:** open **Edge Functions**, open the function (or create one with the same name), replace its code with the `index.ts` from this folder, and click **Deploy updates**. Add secrets under **Edge Functions → Secrets**.

**Supabase CLI**, from the repository root:

```bash
supabase link --project-ref your-project-ref
supabase secrets set GEMINI_API_KEY=your-gemini-key
supabase functions deploy generate-questions
supabase functions deploy grade-answers
supabase functions deploy study-tips
```

## Running locally

Copy `generate-questions/.env.example` to `generate-questions/.env`, add your key, then from the repository root:

```bash
supabase functions serve --env-file supabase/functions/generate-questions/.env
```

`.env` files in this folder are ignored by git, so the key isn't committed.
