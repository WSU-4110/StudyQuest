# Installation

How to set up StudyQuest on your own computer, build it, and deploy it.

The live site is at <https://study-quest-phi.vercel.app/>.

## System requirements

| Requirement | Version / notes |
| --- | --- |
| Operating system | Windows, macOS, or Linux |
| [Node.js](https://nodejs.org/) | 20.19 or newer, or 22.12 or newer (required by Vite 8). The latest LTS release is recommended. |
| npm | Comes with Node.js |
| [Git](https://git-scm.com/) | Any recent version |
| Web browser | A current version of Chrome, Edge, Firefox, or Safari |
| [Supabase](https://supabase.com/) project | Needed for accounts, study sets, results, and rewards. A free project works. |
| Gemini API key | Optional. Only needed for study tips and for generating questions from a file. Get one from [Google AI Studio](https://aistudio.google.com/). |

Check your versions:

```bash
node --version
npm --version
git --version
```

### What the project uses

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS 4
- **Backend:** Supabase (Postgres database, authentication, and Edge Functions)
- **AI:** Google Gemini, called from the `generate-questions`, `grade-answers` and `study-tips` Supabase Edge Functions
- **Reading uploaded files:** pdf.js for PDFs, Mammoth for Word files
- **Testing:** Vitest and React Testing Library
- **Hosting:** Vercel

## 1. Get the code

```bash
git clone https://github.com/WSU-4110/StudyQuest.git
cd StudyQuest
```

The React app lives in `Frontend/`. The database schema and migrations are in `Backend/`, and all the Supabase Edge Functions are in `supabase/functions/` (its [README](../supabase/functions/README.md) lists what each one does).

## 2. Install dependencies

```bash
cd Frontend
npm install
```

## 3. Connect to Supabase

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows Command Prompt, use `copy .env.example .env` instead.

2. In the Supabase Dashboard, open **Project Settings → API** and copy the project URL and the `anon` public key into `Frontend/.env`:

   ```
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

`.env` is not committed to Git, so every teammate needs to create their own. If these values are missing, the app shows "Supabase is not configured."

## 4. Set up the database

Run SQL files in the **SQL Editor** in the Supabase Dashboard: paste in a whole file and run it. Pick the case that fits your project.

**New, empty project:**

Run all of `Backend/schema.sql`. It creates every table, row-level security policy, and function the app uses: study sets and their question pictures (including the public `question-images` Storage bucket), quiz and game attempts, XP and coins, friends, the shop, avatars, profiles, and achievements and titles. It already includes everything the migrations in `Backend/migrations/` add, so a new project doesn't need any of them.

> **Warning:** `schema.sql` starts by dropping existing tables. Never run it on a project that already has data you want to keep.

**Existing project that already has the tables:** don't run `schema.sql`. Run only the migrations you haven't applied yet, one at a time, in the order shown in the table. Don't run a migration twice: `20261206_add_shop_and_inventory.sql` and `20261207_add_achievements_and_titles.sql` create tables and fail the second time.

The order isn't the same as the filename order. Several migrations rebuild the `public_profiles` view, and Postgres refuses a rebuilt view that drops a column the previous version had, so each one has to run after the version it extends.

| Order | Migration |
| --- | --- |
| 1 | `20261112_add_missed_questions_to_game_attempts.sql` |
| 2 | `20261204_add_friend_activity_function.sql` |
| 3 | `20261204_add_friend_search_functions.sql` |
| 4 | `20261204_add_friends_weekly_xp.sql` |
| 5 | `20261204_use_user_chosen_usernames.sql` |
| 6 | `20261205_add_avatar_to_users.sql` |
| 7 | `20261206_add_shop_and_inventory.sql` |
| 8 | `20261206_add_public_profiles.sql` |
| 9 | `20261206_update_profile.sql` |
| 10 | `20261207_study_sets_tables.sql` |
| 11 | `20261207_migrate_study_set_blobs.sql` (only for study sets saved the old way, see below) |
| 12 | `20261207_add_profile_statistics.sql` |
| 13 | `20261207_extend_profile_with_avatars.sql` |
| 14 | `20261207_add_achievements_and_titles.sql` |
| 15 | `20261207_add_profile_public_study_sets.sql` |
| 16 | `20261208_remove_auth_users_from_public_profiles.sql` |
| 17 | `20261208_limit_users_update_columns.sql` |
| 18 | `20261208_user_avatars.sql` |
| 19 | `20261216_question_images.sql` (adds question pictures and the `question-images` Storage bucket) |

If your project still stores study sets the old way, as one JSON list per user in the `studysets` table, run `20261207_study_sets_tables.sql` and then `20261207_migrate_study_set_blobs.sql` to move each set into its own row.

**Email links (every project):** the confirmation and password reset emails send people to `/confirm-email` and `/reset-password`. In the Supabase Dashboard, open **Authentication → URL Configuration** and add both addresses to **Redirect URLs**, for local development and for your deployed site, for example `http://localhost:5173/confirm-email` and `http://localhost:5173/reset-password`. Until you do, Supabase sends people to the Site URL instead and the links do not work.

## 5. Set up the AI features (optional)

Three features use Gemini through Supabase Edge Functions: study tips, checking reworded short answers, and generating questions from a file. The Gemini API key stays in Supabase and is never added to the frontend `.env`. The rest of the app works without this step.

### Study tips

The Results tab on your profile can generate study tips with Gemini for each saved attempt, on demand.

1. In the Supabase Dashboard, open **Edge Functions** and create a function named `study-tips`. Paste in `supabase/functions/study-tips/index.ts` and deploy it.
2. In **Edge Functions → Secrets**, add `GEMINI_API_KEY` with your Gemini API key. The function uses the `gemini-3.5-flash-lite` model, so no model secret is needed.
3. Make sure JWT verification is turned on for the function. The Results tab calls it through the signed-in Supabase client.

Tips use the missed questions saved with each practice quiz and game attempt. Attempts saved before the `missed_questions` column was added don't have that data.

If you use the [Supabase CLI](https://supabase.com/docs/guides/cli) instead, from the repository root:

```bash
supabase link --project-ref your-project-ref
supabase secrets set GEMINI_API_KEY=your-gemini-key
supabase functions deploy study-tips
```

### Checking reworded short answers

Short answers are first checked in the browser, which allows small typos (one letter off in answers of 5 or more letters) and ignores case, punctuation, accents and a leading "the", "a" or "an". In the practice quiz, typed answers that still don't match are sent to an Edge Function named `grade-answers`, which asks Gemini whether they mean the same as the answer key. Only signed-in users' answers are checked this way. Game modes use the browser check only.

1. Deploy `supabase/functions/grade-answers/index.ts` the same way as `study-tips`, with JWT verification turned on.
2. It uses the same `GEMINI_API_KEY` secret. To use a model other than `gemini-3.5-flash-lite`, add a `GEMINI_MODEL` secret.

With the CLI: `supabase functions deploy grade-answers`. Until it is deployed, the practice quiz shows a note and grades on spelling only.

### Generating questions from a file

The **Generate questions from a file** panel on the create page reads the uploaded PDF, Word file, or image in the browser, then sends the text or images to a Supabase Edge Function named `generate-questions`. That function calls Gemini and returns a title and cards.

1. Deploy `supabase/functions/generate-questions/index.ts` the same way as `study-tips`, with JWT verification turned on.
2. It uses the same `GEMINI_API_KEY` secret. Optional secrets: `GEMINI_MODEL` to pick the model (default `gemini-flash-lite-latest`) and `GEMINI_FALLBACK_MODELS`, a comma-separated list of models to try when the main one fails.

With the CLI: `supabase functions deploy generate-questions`. Until it is deployed, generating from a file shows an error, and everything else still works.

## 6. Run the app locally

From `Frontend/`:

```bash
npm run dev
```

Open <http://localhost:5173>. Vite reloads the page as you edit files.

## 7. Run the tests

From `Frontend/`:

```bash
npm test
```

This runs every test once with Vitest. To rerun them each time you save a file, use `npm run test:watch`.

## 8. Build for production

From `Frontend/`:

```bash
npm run build
```

The built site is written to `Frontend/dist/`. To check the production build locally:

```bash
npm run preview
```

Then open <http://localhost:4173>.

A warning that some chunks are larger than 500 kB is expected and does not stop the build.

## 9. Deploy to Vercel

1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Set **Root Directory** to `Frontend`. Vercel detects Vite, so the defaults (`npm run build`, output folder `dist`) are correct.
3. Under **Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env`.
4. Deploy.

`Frontend/vercel.json` sends every route to `index.html`, so links like `/studysets/...` work when the page is refreshed.

## Available scripts

Run these from `Frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server at <http://localhost:5173> |
| `npm run build` | Builds the production site into `dist/` |
| `npm run preview` | Serves the built site at <http://localhost:4173> |
| `npm test` | Runs all the tests once with Vitest |
| `npm run test:watch` | Reruns the tests each time you save a file |
| `npm run lint` | Checks the code with Oxlint |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Supabase is not configured" | `Frontend/.env` is missing or has empty values. Check step 3, then restart `npm run dev`. |
| Changes to `.env` aren't picked up | Vite only reads `.env` when it starts. Stop the dev server and run `npm run dev` again. |
| Results screen says "Could not save game result" | The `game_attempts` table or its `missed_questions` column is missing. See step 4. |
| Profiles, achievements, or titles don't load | The database was set up from an older `schema.sql` that didn't include the profile migrations. Run the ones you're missing, in the order shown in step 4. |
| A migration fails with "cannot drop columns from view" | The migrations ran out of order. Run them in the order shown in step 4. |
| Study tips don't load | The `study-tips` Edge Function isn't deployed or `GEMINI_API_KEY` isn't set. See step 5. |
| Generating questions from a file shows an error | The `generate-questions` Edge Function isn't deployed to your project. See step 5. |
| `npm install` or `npm run dev` fails with a Node.js version error | Update Node.js to 20.19+ or 22.12+. |
| A page shows 404 after refreshing on Vercel | Make sure `vercel.json` is in `Frontend/` and the Vercel root directory is `Frontend`. |
