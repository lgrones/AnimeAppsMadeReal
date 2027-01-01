# <img src="public/assets/logo.webp" width="30" height="30" /> [AniApps](https://www.aniapps.dev)

The messenger from the anime *Yuuki Yuuna is a Hero*, made real. Everyone can read along, and people who log in can write, in public or privately to each other.

## Run it

```sh
pnpm install && pnpm --dir functions install
pnpm emulators   # terminal 1: local Firebase, needs Java and the Firebase CLI
pnpm dev         # terminal 2: https://localhost:4321
```

Development never touches the live chat. `node scripts/seed.mjs` adds sample messages, and the login dialog offers a test user.

## Check it

```sh
pnpm validate        # lint, types and unit tests
pnpm test:emulator   # database rules and functions (stop `pnpm emulators` first)
pnpm test:e2e        # Chromium, Firefox and WebKit, with both terminals above running
```

## How it is built

- **`src/`** is the Astro site. `domain` holds pure logic such as arc geometry, `services/firebase` is the only code that talks to Firebase, `presentation` is everything visible.
- **`functions/src/`** is the server. `business` has one file per action. Browsers can't write messages themselves, so every rule lives here.
- **`database.rules.json`** decides who may read what.
- `.oxlintrc.json` enforces these boundaries.

## Moderate it

Admins are listed in the database under `admins/<uid>: true`. Add yourself in the Firebase console, then open `/admin`. There you can also remove public messages that nobody reported.
The word lists are in `functions/src/domain/blockedWords.ts`.
