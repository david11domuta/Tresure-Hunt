# Break the Snooze · Treasure Hunt

Web app for the event: teams register on the spot, see the 3 zones and 14 tasks, and upload photos and videos. Organizers check and score everything from the admin panel.

- **Teams:** https://break-the-snooze.web.app
- **Organizers:** https://break-the-snooze.web.app/admin

Stack: React + Vite, Firebase Hosting, Firestore, Cloud Storage, Firebase Auth (anonymous for teams, email/password for organizers).

## Firebase setup (one time)

In the [Firebase console](https://console.firebase.google.com/project/break-the-snooze/overview), project `break-the-snooze`:

1. **Blaze plan:** ⚙️ → *Usage and billing* → *Details & settings* → *Modify plan* → Blaze. Cloud Storage requires it. A one-day event stays inside the free quota. Setting a budget alert (e.g. $5) is a good idea.
2. **Firestore:** *Build → Firestore Database → Create database*, location **eur3 (Europe)**, production mode.
3. **Storage:** *Build → Storage → Get started*, the same European location, production mode.
4. **Authentication:** *Build → Authentication → Get started → Sign-in method*: enable **Anonymous** and **Email/Password**.
5. **Organizer accounts:** *Authentication → Users → Add user* (email + password) for each organizer. Copy each user's **UID**, then in *Firestore → Start collection* create the collection `admins` with a document whose **Document ID = UID** (any field, e.g. `name: "Robert"`).

Deploy:

```bash
npm install
npm run deploy        # build + hosting + Firestore/Storage rules
```

**Storage ↔ Firestore permission (required, or every upload fails with "Acces refuzat").** The Storage rules read Firestore to check team membership. Grant it once, using either option:
- From a normal terminal (not a script): `firebase deploy --only storage` and answer **Yes** to *"Cloud Storage for Firebase needs an IAM Role to use cross-service rules"*, **or**
- In [Google Cloud IAM](https://console.cloud.google.com/iam-admin/iam?project=break-the-snooze), tick *Include Google-provided role grants*, then *Grant access*: principal `service-502690490611@gcp-sa-firebasestorage.iam.gserviceaccount.com`, role **Firebase Rules Firestore Service Agent**.

Then confirm with `npm run test:smoke`.

## Before the event (Admin → Settings)

| Task | What to fill in |
|---|---|
| Memorie fotografică | One line per symbol: video, symbol, correct count in that video. Videos 1–4 each show one category of objects (`1: pisică = 3`); video 5 mixes all categories (`5: pisică = 2`). Each team gets one symbol per category (videos 1–4) plus a fifth from video 5 with a different name, so the fifth always shares a category with another. Without video-5 lines, the fifth is a second symbol from one of the categories. Then **Assign the symbols to the teams**. |
| Cod numeric | Paste the names, one per line, or paste the whole table (name, code, sum). Codes are computed with the Romanian alphabet (A=1, Ă=2, Â=3 … Z=31), and a warning appears if a pasted code doesn't match its name. Then **Assign 5 codes to each team**. The names stay admin-only; teams see only the codes. |
| Find Waldo | Optional model photo of Waldo, shown to the teams |
| Dezarmează alarma | The 4-digit code + a hint about the monuments |
| Coduri QR | The 5 hints, **Generate codes**, then **Print** and hide them in the Cetate |
| Găsește obiectivul | Upload the 4 reference photos |
| General | Close registration after teams are formed, automatic zone unlocking on/off, announcements for everyone |

Teams that register **after** the assignment get their symbols and codes individually from the team page, or run the assignment again.

## How the game works

- **Teams:** one phone registers the team (name + 4–10 members) and gets a 6-character code. Other phones join with the code.
- **Zones** open in order: Biserica → Bulevard + Parc → Cetate. Organizers open them **for all teams at once** from Admin → Echipe. If *automatic unlocking* is on (Settings → General), a team also moves on by itself once it has submitted all 5 tasks of its current zone.
- **Task pages** show the brief: headline, intro, and "📋 Regulile jocului" (texts in `src/data/zones.js`).
- **Removed task:** "Video reclamă" was dropped. Any old submissions or files for it stay in Firestore/Storage untouched, but the app ignores them (not shown, not scored).
- **Upload tasks:** each slot accepts a photo or video, with a progress bar. Large photos are compressed. Files can be replaced until the task is approved. "S N O O Z E" opens letter by letter.
- **Comic Page:** the team picks one of the 4 stories, then uploads 4–6 photos in order (each photo slot opens after the previous one).
- **Memorie fotografică:** the videos play on an external screen (twice). The answer form is open from the start, shows each team's symbols (grouped by video), and saves drafts automatically.
- **Cod numeric:** 5 codes per team, each with its own answer field. The answer is checked by the security rules against the hidden names. Diacritics, capitals, spaces and hyphens don't matter.
- **Alarm:** an emergency-style tone, vibration and flashing screen, with a timer. Attempts and "snooze" uses are recorded.
- **Coduri QR:** scanned from the app (camera) or with the phone's camera app (opens `/qr/...`). A separate progress bar shows on the team's home screen.
- **Scoring:** the organizer approves each task with points or sends it back with a message. Points are suggested automatically: memory 2 per correct count, cipher 2 per decoded name, alarm and QR. The leaderboard has a big-screen mode for a projector.

## Development

```bash
npm run dev               # local, against production Firebase
npm run emulators         # terminal 1: local emulators (UI at http://localhost:4000)
npm run dev:emulators     # terminal 2: app against the emulators
```

## Tests

```bash
npm test                  # everything below except the smoke test
npm run test:unit         # symbol assignment rules (plain Node, no emulators)
npm run test:rules        # Firestore + Storage security rules (emulators, needs Java)
npm run test:e2e          # real-browser tests (Playwright, mobile Chrome) against the emulators
npm run test:e2e:ui       # same, in Playwright's interactive UI (watch / step-through / time travel)
npm run test:smoke        # LIVE site: registers "TEST smoke – ștergeți" + uploads a photo
```

- `test:e2e` starts the emulators and the dev server by itself, wipes the emulator data, and creates an organizer account (`admin@e2e.test`). It covers registration and joining, task briefs, opening zones for everyone, uploads, the comic story and photo order, the Waldo model photo, S-N-O-O-Z-E, memory answers, the 5 cipher codes, the alarm, QR scans, organizer settings, review with suggested points, the leaderboard, and a check that every page fits a phone screen.
- Screenshots of the main screens are saved to `test-results/screens/`. The HTML report is in `playwright-report/`, with traces for failed tests.
- After `test:smoke`, delete the `TEST smoke` team from Admin → Echipe.
- First run on a new machine: `npx playwright install chromium`.

Main files: `src/data/zones.js` (all task texts and settings), `firestore.rules`, `storage.rules`.

Uploaded files are in Storage under `teams/<CODE>/<task>/`, and can be downloaded from the console or the admin panel.
