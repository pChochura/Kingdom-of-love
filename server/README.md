# The server of Kingdom of Love

The World Fair, where players show their kingdoms, and accounts that keep kingdoms online. The game plays without it. How to call it is in [API.md](API.md).

It is one [Edge Function](https://supabase.com/docs/guides/functions) of Supabase, called `kingdom`, with a Postgres database. It uses one library, [postgres.js](https://github.com/porsager/postgres), to talk to it. Of Supabase it uses nothing else: not its sign-in, which would store e-mail addresses, nor its Data API. It runs since 29 December 2026, in the project `iwyrywyqjowzxcjcnujk`.

## Trying it out

You need Node 24 or newer. In this folder:

```sh
npm ci
npm test
```

`npm test` builds the server and runs it on this computer, in Deno and with a real Postgres, which come with `npm ci` (about 390 MB). Docker is not needed. Keys made for the tests stand in for those of Google and Apple. The network is used only once, when Deno fetches postgres.js.

| Command | |
|---|---|
| `npm run try` | A server for building the game's pages: `http://localhost:8797`, empty every time, with made-up players to sign in. The game has to run at `http://localhost:8000` |

## Files

| | |
|---|---|
| `src/index.js`, `supabase/config.toml` | Everything that belongs to Supabase |
| `src/database.js` | How the other files ask the database |
| `settings.env` | Settings that are not secret |
| `src/routes.js`, `src/http.js` | All calls, and what is checked around each |
| `src/limits.js`, `src/who.js`, `src/secrets.js` | How often, who, and hashes |
| `src/fair.js`, `src/calendar.js`, `src/admin.js` | The World Fair, its themes, and looking after it |
| `src/accounts.js`, `src/identity.js`, `src/apple.js` | Signing in and deleting an account |
| `src/online.js` | Kingdoms saved online |
| `src/saves.js`, `src/pictures.js` | Checking what is sent |
| `supabase/migrations/` | The tables. Never change a file that was used already; add another one with a later number |

**Moving to another provider** means a new `src/index.js`: a Postgres database, the caller's address, and something that runs `game.tidy()` once an hour. All other files stay.

**Why pictures are in the database** and not in Supabase's store for files: this way a kingdom and its picture appear, change and disappear in one step, and deleting an account cannot leave a picture behind. When the fair gets busy, they are the first thing to move, see below.

**The server uses the game's own files** `kingdom.js` and `lands.js` to count people and to know the maps. So after a change to buildings or maps, **deploy the server before the game**; otherwise it refuses saves with a new map, or counts too few people.

## What it costs

Prices from 29 December 2026, in US dollars without tax.

| | Free plan | Pro plan |
|---|---|---|
| A month | $0 | **$25** |
| Calls | 500,000 a month | 2 million a month, then $2 a million |
| Sent out | 5 GB a month | 250 GB a month, then $0.09 a GB |
| Database, size | 500 MB | 8 GB, then $0.125 a GB |
| Backups | none | every day, kept for 7 days |
| Without visitors | **pauses after a week** | keeps running |

An estimate, not a measurement. It assumes about 100 calls for a visit to the fair, most of them pictures of 150 KB:

| Visits a day | Calls a month | Sent out a month | A month |
|---|---|---|---|
| 10 | 30,000 | 4 GB | **$0**, on the free plan |
| up to about 500 | 1.5 million | 200 GB | **$25** |
| 1,000 | 3 million | 400 GB | about **$41** |
| 10,000 | 30 million | 4,000 GB | about **$420** |

**Begin with the free plan and take Pro before the game is released with this server.** A paused project would mean no fair, and no way to open kingdoms saved online, until somebody wakes it up by hand; and without backups a mistake could cost players their kingdoms.

Nearly all of the cost at the larger sizes is pictures. Long before 1,000 visits a day, send small ones to the lists and serve them from Supabase's store for files, where they are cached: that takes most of the calls and the amount away. On Pro, leave the [spend cap](https://supabase.com/docs/guides/platform/cost-control) on: then Supabase stops at what the plan includes instead of charging more.

Sources: [prices](https://supabase.com/pricing), [limits of functions](https://supabase.com/docs/guides/functions/limits), [backups](https://supabase.com/docs/guides/platform/backups).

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
| **A keyed hash of the internet address**, with how often it called that minute, and how often it shared, gave flowers, reported or began to sign in that day | Against abuse | Until the minute or, at midnight UTC, the day is over, then removed within about an hour |

**Not stored in the database:** names, e-mail addresses, internet addresses, the kind of device or browser, cookies, or who visited which kingdom. For a few days the log of Supabase knows more, see below. The identity token of Google and Apple may contain an e-mail address; it is checked and forgotten.

What else the policy has to say:

- **Supabase** carries every call. Its own log keeps the internet address, the kind of device or browser and what was called, for [7 days](https://supabase.com/docs/guides/observability/log-field-reference) on Pro and one day on the free plan. This cannot be turned off. The server itself writes only the kind of an unexpected error, never an address or anything that was sent.
- **Backups.** On Pro, Supabase keeps a [copy of every day for 7 days](https://supabase.com/docs/guides/platform/backups). Until then, something deleted is still in there, though nobody can reach it through the game. The counts by address are in no backup.
- **Google or Apple** learn that the player signs in to this game. On signing in, the server fetches their public keys, without saying for whom. When somebody deletes an account made with Apple, it sends Apple the code from signing in once more.
- **Names are free text.** A save can also hold the name of an old kingdom. Players could write personal things there, and everybody would see them.
- The present policy says that the game collects nothing and has no accounts. That stops being true with the first version that uses this server, and so do the answers in the forms of Google Play and the App Store.

## Setting it up

Steps 1 and 2 are done, apart from the Google ids for Android and iOS. Apple is not. Only the owner can do them, because it needs accounts and money.

### 1. Supabase

1. Make a project at [supabase.com/dashboard](https://supabase.com/dashboard). Choose a **region in the EU**, such as Frankfurt; it cannot be changed later. Let it make the database password and keep that in a password manager.
2. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). Then, in this folder, with the reference of the project (the letters in the address of its dashboard):

   ```sh
   npm ci
   supabase login
   supabase link --project-ref REFERENCE
   ```

3. Make two secrets. The server refuses to work without the first, and the owner's calls without the second. Keep the second in a password manager.

   ```sh
   supabase secrets set ADDRESS_KEY=$(openssl rand -hex 32)
   ADMIN_SECRET=$(openssl rand -hex 32); echo "$ADMIN_SECRET"
   supabase secrets set ADMIN_SECRET=$ADMIN_SECRET
   supabase secrets set --env-file settings.env
   ```

4. Make the tables, then put the server online:

   ```sh
   supabase db push --remote
   npm run build
   supabase functions deploy kingdom --use-api
   ```

5. The address for the game is `https://REFERENCE.supabase.co/functions/v1/kingdom`. This should answer with the theme of the week:

   ```sh
   curl https://REFERENCE.supabase.co/functions/v1/kingdom/v1/fair/calendar
   ```

After a change to the server, do step 4 again. The keys that Supabase shows in the dashboard (`anon`, `service_role` and so on) are not needed anywhere. Never put them into the game.

### 2. Google (free)

In the [Google Cloud console](https://console.cloud.google.com/auth/clients): make a project, fill in the consent screen without any extra scopes, and publish it. Then make client ids:

- **Web**, with `https://pchochura.github.io` as an authorised origin. The Android app uses this id too, when it asks for a token.
- **Android**, with the package name and the SHA-1 of the signing key. With Google Play's own signing, that is the one shown in the Play Console.
- **iOS**, with the bundle id.

Put the ids that can stand in a token as `aud`, the web and the iOS one, into `GOOGLE_CLIENT_IDS` in `settings.env`, with a comma between them. They are not secret. Then `supabase secrets set --env-file settings.env`.

### 3. Apple (needs the Apple Developer Program, $99 a year)

The App Store asks for it anyway. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources):

1. Turn on *Sign in with Apple* for the App ID `com.pointlessgames.kingdomoflove`.
2. For the browser and Android, make a **Services ID** that belongs to this App ID, with the domain `pchochura.github.io` and the page to return to. Because they belong together, a player is the same one everywhere.
3. Make a **key** for *Sign in with Apple* and download the `.p8` file, which is possible only once. Never put it into the repository.

Put the App ID and the Services ID into `APPLE_CLIENT_IDS`, and the team and key ids into `APPLE_TEAM_ID` and `APPLE_KEY_ID`. Then:

```sh
supabase secrets set --env-file settings.env
supabase secrets set APPLE_KEY="$(cat AuthKey_XXXXXXXXXX.p8)"
```

Without the key everything works, but deleting an account does not take back the permission at Apple, which [the App Store asks for](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/).

## Looking after the fair

Somebody has to look at the reports, best every day: the server sends no message when one comes in.

```sh
SERVER=https://REFERENCE.supabase.co/functions/v1/kingdom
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

- GitHub Pages publishes the whole repository, so everybody can read this folder, as on GitHub. There is nothing secret in it: secrets are set on the server, and `.gitignore` keeps `.env` and `.p8` files out.
- **A bouquet counts for a device, not for a person.** Whoever makes up new keys can give many, held back only by the limits for an address. Without accounts there is no better way, so do not hang prizes on flowers.
- All limits are counted in the database, so they are exact.
- A shared kingdom is checked only from outside here. Whether it keeps the rules is up to the visitor's game.
- Apple can also [tell a server](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) when somebody takes back the permission or deletes their Apple Account. This is not built. The session goes on until the player signs out or deletes the account in the game.
