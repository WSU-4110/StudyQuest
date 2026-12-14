# StudyQuest frontend

The React app for StudyQuest. To set it up (Supabase keys, the database, and the Edge Functions), follow [docs/installation.md](../docs/installation.md).

## Commands

Run these from this folder:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server at <http://localhost:5173> |
| `npm test` | Runs all the tests once with Vitest |
| `npm run test:watch` | Reruns the tests each time you save a file |
| `npm run build` | Builds the production site into `dist/` |
| `npm run preview` | Serves the built site at <http://localhost:4173> |
| `npm run lint` | Checks the code with Oxlint |

## Where things are

| Path | What's in it |
| --- | --- |
| `src/<Name>-Page/` | One folder per page: the page component, its CSS, and its tests |
| `src/Game-Page/` | The game modes. Each mode's settings are in `modes/`, its rules in a `*Engine.js` file, and its screen in a component such as `SpeedRound.jsx`. |
| `src/components/` | Parts shared across pages: the navbar, route guards, the pixel avatar, the pager, and friend search and notifications |
| `src/lib/` | Helpers: the Supabase client, study set data, avatar options, and reading uploaded files |
| `src/services/` | Supabase calls for rewards, friends, profiles, the shop, avatars, and achievements |
| `src/style/` | The site-wide theme. Colors and fonts are in `StudyQuest-theme.css`, and the pixel-art boxes and buttons are in `StudyQuest-pixel.css`. |
| `src/assets/` | Images and fonts |

Tests sit next to the code they test, either beside the file or in a `__tests__/` or `tests/` folder. `src/test/setup.js` runs before them.

## Pixel theme

Every page uses the classes in `src/style/StudyQuest-pixel.css`:

| Class | Use it for |
| --- | --- |
| `.pixel-panel` | A box with a drop shadow |
| `.pixel-btn` | A raised button that presses down when clicked. Add `.pixel-btn--gold` for the main action on a screen, or `.pixel-btn--ghost` for a quieter one. |
| `.pixel-heading` | Page titles in the pixel font |
| `.px-round` | Stepped pixel corners on any other box, such as an input or a card. Add `.px-round--drop` for a drop shadow, or `.px-round--raise` for a button-style shadow. |
| `.pixel-progress` | A progress bar. Set the fill width on the inner `<span>`. |

These boxes draw their corners with their background, so a few rules are easy to trip on:

- Don't set `background`, `border`, or `box-shadow` on them. Set the colors with custom properties instead: `--r-fill` for the inside, `--r-line` for the border, and `--r-drop` for the shadow.
- Write `0px`, not `0`, when you set one of the `--r-*` sizes (for example `--r-e: 0px`). A bare `0` breaks the corner shape.
- An outline gets cut off by the corners, so show keyboard focus by changing `--r-line`, usually to `var(--px-gold)`.
- Use the color variables, such as `--px-surface`, `--px-ink`, `--px-muted`, `--px-gold`, and `--px-mint`, instead of new color values.

All CSS is global, whichever file it's in. Put a page's rules under its root class (for example `.study-set-detail .card-count`), and search for a class name before restyling it, since another page may use it too.
