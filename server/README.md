# The server of Kingdom of Love

The World Fair, where players show their kingdoms, and accounts that keep kingdoms online. The game plays without it. How to call it is in [API.md](API.md).

It is a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with a [D1](https://developers.cloudflare.com/d1/) database, which is SQLite. It uses no libraries; the two tools in `package.json` are only for building and testing. Nothing has been deployed yet.

## Trying it out

You need Node 24 or newer. In this folder:

```sh
npm ci
npm test
```

`npm test` builds the server and runs it on this computer, in the same program that Cloudflare uses. Keys made for the tests stand in for those of Google and Apple, and nothing uses the network.

| Command | |
|---|---|
| `npm run try` | A server for building the game's pages: `http://localhost:8797`, empty every time, with made-up players to sign in. The game has to run at `http://localhost:8000` |
| `npm run dev` | The server with its real settings. Keeps its database in `.wrangler/`. Copy `.dev.vars.example` to `.dev.vars` first |

## Files

| | |
|---|---|
| `src/index.js`, `wrangler.jsonc` | Everything that belongs to Cloudflare |
| `src/routes.js`, `src/http.js` | All calls, and what is checked around each |
| `src/limits.js`, `src/who.js`, `src/secrets.js` | How often, who, and hashes |
| `src/fair.js`, `src/calendar.js`, `src/admin.js` | The World Fair, its themes, and looking after it |
| `src/accounts.js`, `src/identity.js`, `src/apple.js` | Signing in and deleting an account |
| `src/online.js` | Kingdoms saved online |
| `src/saves.js`, `src/pictures.js` | Checking what is sent |
| `migrations/` | The tables. Never change a file that was used already; add the next number |

**Moving to another provider** means a new `src/index.js`: a database that runs SQLite, a count of calls in a minute, the caller's address, and something that runs once an hour. All other files stay.

**Why pictures are in the database** and not in R2, Cloudflare's store for files: this way a kingdom and its picture appear, change and disappear in one step, and deleting an account cannot leave a picture behind. At 200 KB at most, that costs next to nothing. If the database ever comes near 10 GB, which is the most D1 allows, the pictures are the first thing to move.

**The server uses the game's own files** `kingdom.js` and `lands.js` to count people and to know the maps. So after a change to buildings or maps, **deploy the server before the game**; otherwise it refuses saves with a new map, or counts too few people.

## What it costs

Prices from 28 December 2026, in US dollars without tax.

| | Free plan | Workers Paid |
|---|---|---|
| A month | $0 | **$5** |
| Calls | 100,000 a day | 10 million a month, then $0.30 a million |
| Computing | 10 ms a call | 30 million ms a month, then $0.02 a million |
| Database, read | 5 million rows a day | 25 billion rows a month |
| Database, written | 100,000 rows a day | 50 million rows a month |
| Database, size | 500 MB | 5 GB, then $0.75 a GB, 10 GB at most |

An estimate, not a measurement. It assumes about 100 calls for a visit to the fair (most of them pictures), 3 ms of computing a call, and 160 KB for a shared kingdom:

| Visits a day | Shared / saved online | Calls a month | A month |
|---|---|---|---|
| up to about 1,000 | 5,000 / 10,000 | 3 million | **$5** |
| 10,000 | 30,000 / 60,000 | 30 million | about **$16** ($5, calls $6, computing $1.20, size $3.20) |

At the larger size the database comes near its limit, and the pictures should move to R2.

**The $5 plan is the one to take.** The free one is enough for trying things out, but sharing a large kingdom took about 7 ms on a fast computer, too close to its 10 ms. In the dashboard, set a [spending limit](https://developers.cloudflare.com/workers/platform/spend-management/) too: it stops calls and computing from costing more than you want, but not the database.

Sources: [Workers prices](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 prices](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [R2 prices](https://developers.cloudflare.com/r2/pricing/).

## What is stored

This is the complete list, for the privacy policy.

| What | Why | For how long |
|---|---|---|
| **A shared kingdom:** its save, picture and name, day, people, islands, map, theme, flowers, when it was shared and changed, and whether it is hidden | To show it to everybody | Until the player, or the owner of the game, removes it |
| **A hash of the device's key** with every kingdom shared without an account | So that only this device can change or remove it | As long as the kingdom |
| **A bouquet:** a hash made of the device's key and the kingdom | One for each device. Bouquets of the same device cannot be told to belong together | Until it is taken back or the kingdom is removed |
| **A report:** such a hash, the reason (one of three) and the time | So that the owner can look at it | Until the owner decides, or the kingdom is removed |
| **An account:** Google or Apple, the number by which they know this player for this game, and when it was made | To know the player again | Until the account is deleted |
| **Sessions:** a hash of each session, and when it ends | To stay signed in | Until signing out, or 180 days after it was last renewed |
| **Kingdoms saved online:** save, journal, name, day, people, islands, map, times | To play on another device | Until the player removes them or deletes the account |
| **Beginning to sign in:** a random number | So that a sign-in cannot be used twice | Ten minutes, then removed within the hour |
| **A keyed hash of the internet address**, with how often it shared, gave flowers, reported or began to sign in that day | Against abuse | Until midnight UTC, then removed within about an hour |

**Not stored:** names, e-mail addresses, internet addresses, the kind of device or browser, cookies, or who visited which kingdom. The identity token of Google and Apple may contain an e-mail address; it is checked and forgotten.

What else the policy has to say:

- **Cloudflare** carries every call and so sees the internet address, like any host. It also counts calls for one minute by address, in memory. Its log of calls is turned off in `wrangler.jsonc`; keep it so. The server itself writes only the kind of an unexpected error, never an address or anything that was sent.
- **Backups.** Cloudflare can bring the database back to any minute of the [last 30 days](https://developers.cloudflare.com/d1/reference/time-travel/) (7 on the free plan). Until then, something deleted is still in there, though nobody can reach it through the game.
- **Google or Apple** learn that the player signs in to this game. On signing in, the server fetches their public keys, without saying for whom. When somebody deletes an account made with Apple, it sends Apple the code from signing in once more.
- **Names are free text.** A save can also hold the name of an old kingdom. Players could write personal things there, and everybody would see them.
- The present policy says that the game collects nothing and has no accounts. That stops being true with the first version that uses this server, and so do the answers in the forms of Google Play and the App Store.

## Setting it up

Nothing of this has been done. Only the owner can do it, because it needs accounts and money.

### 1. Cloudflare ($5 a month)

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com), choose *Workers Paid*, and set a spending limit.
2. In this folder: `npx wrangler login`, then `npx wrangler d1 create kingdom-of-love --jurisdiction=eu`. This keeps the data in the EU and [cannot be changed later](https://developers.cloudflare.com/d1/configuration/data-location/). Put the id it prints into `wrangler.jsonc`; the id is not a secret.
3. Make two secrets. The server refuses to work without the first, and the owner's calls without the second. Keep the second in a password manager.

   ```sh
   openssl rand -hex 32 | npx wrangler secret put ADDRESS_KEY
   openssl rand -hex 32 | tee /dev/tty | npx wrangler secret put ADMIN_SECRET
   ```

4. `npx wrangler d1 migrations apply kingdom-of-love --remote`, then `npx wrangler deploy`. It prints the address of the server, which the game needs. An own domain is not necessary, but with one the address could stay the same with another provider, also for apps that are installed already.

### 2. Google (free)

In the [Google Cloud console](https://console.cloud.google.com/auth/clients): make a project, fill in the consent screen without any extra scopes, and publish it. Then make client ids:

- **Web**, with `https://pchochura.github.io` as an authorised origin. The Android app uses this id too, when it asks for a token.
- **Android**, with the package name and the SHA-1 of the signing key. With Google Play's own signing, that is the one shown in the Play Console.
- **iOS**, with the bundle id.

Put the ids that can stand in a token as `aud`, the web and the iOS one, into `GOOGLE_CLIENT_IDS` in `wrangler.jsonc`, with a comma between them. They are not secret.

### 3. Apple (needs the Apple Developer Program, $99 a year)

The App Store asks for it anyway. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources):

1. Turn on *Sign in with Apple* for the App ID `com.pointlessgames.kingdomoflove`.
2. For the browser and Android, make a **Services ID** that belongs to this App ID, with the domain `pchochura.github.io` and the page to return to. Because they belong together, a player is the same one everywhere.
3. Make a **key** for *Sign in with Apple* and download the `.p8` file, which is possible only once. Never put it into the repository.

Put the App ID and the Services ID into `APPLE_CLIENT_IDS`, and the team and key ids into `APPLE_TEAM_ID` and `APPLE_KEY_ID`. Then:

```sh
npx wrangler secret put APPLE_KEY < AuthKey_XXXXXXXXXX.p8
npx wrangler deploy
```

Without the key everything works, but deleting an account does not take back the permission at Apple, which [the App Store asks for](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/).

## Looking after the fair

Somebody has to look at the reports, best every day: the server sends no message when one comes in.

```sh
SERVER=https://…            # the address that wrangler printed
read -rs SECRET             # then paste ADMIN_SECRET: this way it does not end up in the history of the terminal
ask() { curl -s -H @<(echo "Authorization: Admin $SECRET") -H 'Content-Type: application/json' "$@"; }

ask $SERVER/v1/admin/reports                                                     # what was reported
ask $SERVER/v1/admin/kingdoms/ID                                                 # one of them, with its picture
ask -X PATCH  $SERVER/v1/admin/kingdoms/ID -d '{ "hidden": true }'               # hide it
ask -X DELETE $SERVER/v1/admin/kingdoms/ID/reports                               # nothing wrong with it
ask -X DELETE $SERVER/v1/admin/kingdoms/ID                                       # remove it for good
ask -X PUT    $SERVER/v1/admin/calendar/2027-01 -d '{ "start": "K7QP" }'         # the map of a month
ask -X PUT    $SERVER/v1/admin/calendar/2027-W02 -d '{ "theme": { "en": "Snow", "pl": "Śnieg" } }'
```

If a secret gets known, set a new one in the same way: the old one stops working at once.

## Good to know

- GitHub Pages publishes the whole repository, so everybody can read this folder, as on GitHub. There is nothing secret in it: secrets are set on the server, and `.gitignore` keeps `.dev.vars` and `.p8` files out.
- **A bouquet counts for a device, not for a person.** Whoever makes up new keys can give many, held back only by the limits for an address. Without accounts there is no better way, so do not hang prizes on flowers.
- The minute limits are counted apart in each of Cloudflare's places, and not exactly. The daily ones are exact.
- A shared kingdom is checked only from outside here. Whether it keeps the rules is up to the visitor's game.
- Apple can also [tell a server](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) when somebody takes back the permission or deletes their Apple Account. This is not built. The session goes on until the player signs out or deletes the account in the game.
