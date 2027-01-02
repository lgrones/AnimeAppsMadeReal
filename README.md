<div align="center">
  <img src="public/assets/icons/icon-192.png" alt="" width="96">
  <h1>AniApps</h1>
  <p><em>The messenger from the anime Yuuki Yuuna is a Hero, made real.</em></p>
  <p>
    <a href="https://www.aniapps.dev">Open the messenger</a> · <a href="https://www.aniapps.dev/about">Story</a> · <a href="#setup">Setup</a> · <a href="#code">Code</a>
  </p>
  <img src="preview.png" alt="The public chat, a private chat and the list of chats" width="750">
</div>

## Features

- Messages curve around the corner, and every writer picks one of the five fairies, like in the anime.
- Everyone can read the public chat. Writing needs a login with Google or AniList.
- Ideas & news is a second public room, for wishes, bugs and what has changed. It is a plain list, because longer texts are hard to read on a curve.
- Private chats start from a public message, an invitation link or a code.
- Notifications are set per device, and single chats can be muted.
- A short sound plays when a message slides in, as in the anime. It can be turned off under You.
- Phones can add it to the home screen.
- People can report messages and block each other. Admins can remove messages and ban users.

Planned, if there is demand: group chats with friends.

## Setup

You need Node 24, pnpm, Java and the Firebase CLI.

```sh
pnpm install && pnpm --dir functions install

# Terminal 1: local Firebase
pnpm emulators

# Terminal 2: https://localhost:4321
pnpm dev

# Sample messages, once both run. Replaces the local public chat
node scripts/seed.mjs
```

Development never touches the live chat. The login dialog offers a test user there.

## Tests

```sh
# Lint, types and unit tests
pnpm validate

# Database rules and functions. Stop the emulators first
pnpm test:emulator

# Once, before the first browser tests
pnpm exec playwright install

# All three browsers, with both terminals running. Replaces the chat too
pnpm test:e2e
```

GitHub runs all of them for every pull request.

## Deploy

Merging into `main` deploys the site, the functions and the database rules. Nobody can push there directly, and a pull request can only be merged once it is up to date and all tests have passed.

The access is set in the repository variables `DEPLOY_ACCOUNT` and `DEPLOY_PROVIDER`. Without them, nothing is deployed. The functions find their secrets in Google's Secret Manager, so GitHub never sees them.

## Code

An Astro site with React, and Firebase behind it. Browsers can't write messages themselves. They ask the functions, so the rules for writing live there. The linter keeps the layers apart.

| Where | What |
|---|---|
| `src/domain` | Pure logic, such as the geometry of the arcs |
| `src/services` | The only code that talks to Firebase and the device |
| `src/presentation` | Everything visible |
| `functions/src/business` | The server, with one file per action |
| `database.rules.json` | Who may read what |

## Moderation

Admins are listed in the database as `admins/<uid>: true`. Add yourself in the Firebase console, and the app gets an Admin tab. Notifications about reports can be turned on under You.

Blocked words are in [blockedWords.ts](functions/src/domain/blockedWords.ts).

## Contact

Feedback or ideas? Write them into [Ideas & news](https://www.aniapps.dev/#chat=ideas), to me on [AniList](https://anilist.co/user/Alzariel/), or [open an issue](https://github.com/lgrones/AnimeAppsMadeReal/issues).

A fan project, not affiliated with the makers of the series. The code is under the [MIT License](LICENSE).
