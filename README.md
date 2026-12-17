# StudyQuest

StudyQuest turns studying into a game. Students build study sets, test themselves with practice quizzes and game modes, and earn XP, levels, and coins as they go.

**Live site:** <https://study-quest-phi.vercel.app/>

## Purpose

Studying the same notes over and over is boring, and bored students forget what they studied. StudyQuest keeps them engaged by turning their own study material into quizzes and games, rewarding them for finishing, and showing how their scores improve over time so they know what to review next.

## Functionality

- **Accounts:** sign up, log in, confirm your email, and reset a forgotten password. Each user's data is private to their account (Supabase Auth with row-level security).
- **Study sets:** create, edit, and review sets with short-answer, multiple-choice, and true/false questions. Choose who can see each set: only you, your friends, or everyone.
- **Generate questions from a file:** upload a PDF, a Word (.docx) file, or a photo of your notes, and Google Gemini turns it into cards.
- **Discover:** search everyone's public study sets, sort them by newest or most played, preview a set, play it, or copy it into your library.
- **Practice quizzes:** take a quiz from any study set and get a score when you submit.
- **Game modes** using your study set's questions:
  - **Speed Round:** race through a pixel-art woodland against the clock. Right answers add time, wrong answers trip you up, and power-ups freeze the clock, double your distance, or skip a card.
  - **Survival:** descend a dungeon one right answer at a time. Wrong answers cost hearts, upgrades help you go deeper, and missed cards come back as ghosts.
  - **Boss Battle:** a turn-based fight with the Slime King, where every move needs a right answer to land.
  - **Match Up:** match each question to its answer, and sort true/false statements onto True or False.
- **XP, levels, and coins:** finishing a quiz or game earns XP and coins. Your level, XP bar, and coin count are shown in the navigation bar.
- **Results and study tips:** the Results tab on your profile lists your past practice quiz and game attempts with the study set, mode, score, number correct, and date. For any saved attempt, Google Gemini can suggest study tips based on the questions you missed.
- **Avatar:** build a pixel-art character by choosing a body, hairstyle, hair color, skin tone, and clothing colors.
- **Shop and inventory:** spend coins on cosmetics such as hats, face items, and capes, then equip them from the Inventory tab on your profile.
- **Profiles:** your profile shows your avatar, level, title, stats, achievements, and public study sets. You can change your username and bio, and view other players' profiles.
- **Achievements and titles:** reach milestones to earn achievements, and pick a title to show on your profile.
- **Friends:** search for players, send and accept friend requests, see when your friends last studied, and compare XP on a weekly friends leaderboard.
- **Home dashboard:** after you sign in, Home shows your player card, your progress, a "Jump back in" carousel of sets you played recently, your recent sets, and your friends.
- **Pixel-art look:** every page shares one pixel-art theme, and the welcome page opens on an animated dungeon scene.
- **Meet the Party:** a dungeon hall on the welcome page that introduces the team, with each member's avatar, role, and what they worked on.
- **Responsive layout** for desktop and mobile.

See the [product backlog](docs/product-backlog.md) for every requirement and its status.

## Built with

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS 4
- **Backend:** Supabase (Postgres, authentication, Edge Functions)
- **AI:** Google Gemini
- **Reading uploaded files:** pdf.js for PDFs, Mammoth for Word files
- **Testing:** Vitest and React Testing Library
- **Hosting:** Vercel

## Getting started

See [docs/installation.md](docs/installation.md) for system requirements and the install, database, test, build, and deploy steps. The short version, once `Frontend/.env` has your Supabase keys:

```bash
cd Frontend
npm install
npm run dev
```

Run the tests with `npm test`.

## Contributors

| Name | GitHub | Main areas |
| --- | --- | --- |
| Jordan Luong | [@luoj244](https://github.com/luoj244) | Study set page, question types, navigation bar, game modes, home dashboard, pixel theme and responsive layout across pages |
| Salvador Sanchez | [@salvadorsanch17](https://github.com/salvadorsanch17) | Sign up and log in, document upload and Gemini question generation, study set discovery |
| Mason Alhakim | [@Masoooni](https://github.com/Masoooni) | Database schema, account storage, quiz results and progress tracking, friends and social |
| Justin Tran | [@jtran0221](https://github.com/jtran0221) | Supabase client and security, the rewards system (XP, levels, and coins), profile page and achievements |
| Alan Nguyen | [@AlanNguyen05](https://github.com/AlanNguyen05) | Practice quizzes and scoring, testing and bug reports, the shop and inventory, avatar customization |
| Zlata Martova | [@ZlataMartova](https://github.com/ZlataMartova) | Home page, site layout and styling, study set search, 8-bit theme and component styles |

## Project documents

All project documents are in [docs/](docs/README.md):

- [Installation](docs/installation.md)
- [Product backlog](docs/product-backlog.md)
- [Sprint planning](docs/sprint-planning.md)
- [Scrum meetings](docs/scrum-meetings.md)
- [Sprint 1 testing report](docs/testing-sprint-1.md) and [retrospective](docs/retrospective-sprint-1.md)
- [Sprint 2 tasks](docs/sprint-2-tasks.md)
- [Sprint 3 tasks](docs/sprint-3-tasks.md)
