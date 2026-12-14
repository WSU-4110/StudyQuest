# Sprint 3 Tasks

Assigned at the November 30, 2026 planning meeting.

## Zlata — 8-Bit Theme

### Non-Functional Requirements
- **NFR-2:** Responsive design for desktop and mobile devices.
- **NFR-3:** Simple UI that is easy to navigate.
- **NFR-5:** Consistent navigation and design across all pages.

### Tasks
- Pixel font (e.g., "Press Start 2P" for headings, a readable pixel or mono font for body text), a stone, and pixel borders using box-shadow steps or `border-image`.
- A shared pixel component kit in `StudyQuest-components.css`: buttons, panels (scroll or stone tablet), HP/XP bars, modals, tabs and toasts.
- Restyle every page: home, library, quiz, results, games, navbar.
- A reusable level-up and reward animation: coin burst plus a "LEVEL UP!" banner.
- Deliver the component kit by mid-sprint so the others build new pages with it instead of restyling them later.

## Alan — Shop and Inventory

### Functional Requirement
- **FR-8:** Customize the user's avatar.

### Tasks
- `shop_items` catalog table: id, name, slot (hat, armor, weapon, background, frame, title), price, required level and rarity.
- `inventory` and `equipped` tables, which replace the placeholder locker JSON.
- A `purchase_item(item_id)` RPC that checks coins and level, then deducts and grants the item in one transaction.
- Shop page: item grid, rarity colors, "requires Lv 5" locks, and a purchase confirmation.
- A layered pixel avatar component (base, armor, hat, weapon) that is shared by the profile, friends list and navbar.
- Equip and unequip.

## Justin — Profile Page

### Functional Requirements
- **FR-9:** Change usernames.
- **FR-12:** Store account details.

### Tasks
- The `public_profiles` view and its RLS. Others depend on it, so it's due early.
- Your own profile: avatar, username, level, XP bar, title, join date, stats (quizzes taken, average score, best streak, games played), achievement showcase and public study sets.
- Other users' profiles at `/u/:username`, with an "Add friend" button.
- Edit profile: change username with a uniqueness check, a short bio, and choosing which earned title to display.

## Salvador — Study Set Discovery

### Functional Requirement
- **FR-19 (extended):** Search the user's study sets.

### Tasks
- Day-one priority: migrate study sets from the JSON blob into a `study_sets` (and possibly `study_questions`) table, including a migration script for existing data and updates to `StudySetContext.jsx`.
- A visibility toggle (private, friends or public) when creating or editing a set.
- A "Discover" page for searching public sets by title, subject or tag, sorted by newest or most played. Use Postgres full-text search or `ilike` to start.
- A set preview page showing the creator, question count and play count, with "Play" and "Clone to my library" buttons.

## Mason — Friends and Social

### Tasks
- A `friendships` table (requester, addressee, status: pending, accepted or blocked) with RLS.
- Search users by username, send, accept or decline requests, remove friends.
- A friends list showing avatar, level and an online or "last studied" indicator.
- A weekly XP leaderboard among friends.

## Jordan — Asset Creation and Frontend UI Fixes

### Tasks
- Asset creation.
- Frontend UI fixes.
