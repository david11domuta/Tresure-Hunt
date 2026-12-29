# Treasure Hunt Betel

Web app for the event "Tăcerea lui Dumnezeu: ce fac când nu mă simt chemat?". Teams register on the spot, go through 3 stages (9 tasks) and upload photos and videos. Organizers check and score everything from the admin panel.

- **Teams:** https://tresure-hunt-6a7b6.web.app
- **Organizers:** https://tresure-hunt-6a7b6.web.app/admin

Stack: React + Vite, Firebase Hosting, Firestore, Cloud Storage, Firebase Auth (anonymous for teams, email/password for organizers).

## Firebase setup (one time)

In the [Firebase console](https://console.firebase.google.com/project/tresure-hunt-6a7b6/overview), project `tresure-hunt-6a7b6`:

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
- In [Google Cloud IAM](https://console.cloud.google.com/iam-admin/iam?project=tresure-hunt-6a7b6), tick *Include Google-provided role grants*, then *Grant access*: principal `service-264941404723@gcp-sa-firebasestorage.iam.gserviceaccount.com`, role **Firebase Rules Firestore Service Agent**.

Then confirm with `npm run test:smoke`.

## Before the event (Admin → Setări)

| Section | What to fill in |
|---|---|
| Ce vezi e real: citate | One line per quote: `shown quote | correct answer`. |
| Ce vezi e real: audio | Optional recordings and their answers. |
| Cod numeric | One line per word: `name | code`, at least 5. Then **assign 5 codes to each team**. Teams see only the codes. |
| Find Waldo | Optional model photo. |
| Alarmele de la ținte | For each of the 4 targets: exactly 4 questions and a 4-digit code. |
| Coduri QR | **Generate**, then **print** and place them: two per target (`n.1` alarm, `n.2` photo). |
| Pozele de la ținte | The 4 photos to recreate. |
| General | Registration open/closed, automatic unlocking, announcement. |

On each team's page: route (stage order), target order and village roles. Teams that register after the codes were assigned get them from their team page.

**Close registration once the teams are formed.** The alarm code limit is per team, so new teams would give extra attempts.

## How the game works

- **Teams:** one phone registers the team (name + 4–10 members) and gets a 6-character code. Other phones join with it (up to 30 devices). Each phone picks one member name, once; only organizers can free it.
- **Start:** teams see a waiting page until the organizer presses **Dă drumul jocului** (Admin → Echipe).
- **Stages:** House of Joy → Curtea → Satul, in each team's own order. A stage opens for everyone or for one team from the admin panel, or by itself once the previous one is submitted (if automatic unlocking is on).
- **House of Joy:** Ce vezi e real?, Comic Page, Find Waldo, Cod numeric.
- **Curtea:** Găsește ASCULT, Glasul Păstorului, 4 candele aprinse.
- **Satul:** Ceasul echipei and Fă ceva cât încă mai e timp. Roles: Navigator (map with fog), Descifrator, Scanare QR, Fotograf.
- **Targets:** scan `n.1`, activate the alarm, answer the questions to get the code, scan `n.2`, recreate the photo. The security rules accept one new code every 30 seconds per team and alarm, keep the start and stop times (server time), and accept the photo only after the correct code.
- **Scoring:** organizers approve each task with points or send it back. Every scanned QR code adds 5 points. Texts and task settings are in `src/data/zones.js`, targets in `src/data/map.js`.

Uploaded files are in Storage under `teams/<CODE>/<task>/`.

## Development

```bash
npm run dev               # local, against production Firebase
npm run emulators         # terminal 1: local emulators (UI at http://localhost:4000)
npm run dev:emulators     # terminal 2: app against the emulators
```

## Tests

The emulators need the Firebase CLI and Java: `npm i -g firebase-tools@14` works with Java 21, newer versions need Java 25.

```bash
npm test                  # unit + rules + browser tests
npm run test:unit         # game logic (plain Node)
npm run test:rules        # Firestore + Storage security rules (emulators)
npm run test:stress       # many teams at once (emulators); TEAMS, MEMBERS, STEPS, PHOTO_KB
npm run test:e2e          # Playwright, mobile Chrome (emulators)
npm run test:e2e:ui       # same, interactive
npm run test:smoke        # LIVE site: registers "TEST smoke – ștergeți"; uploads a photo if the game is open
```

- First run on a new machine: `npx playwright install chromium`.
- After `test:smoke`, delete the `TEST smoke` team from Admin → Echipe.
