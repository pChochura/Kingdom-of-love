# The server of Kingdom of Love: every call

Everything here starts with `/v1`. The examples use the server for trying things out (`npm run try` in this folder, see [README.md](README.md#trying-it-out)): `http://localhost:8797`, for a game at `http://localhost:8000`.

- [What holds for every call](#what-holds-for-every-call)
- [World Fair](#world-fair)
- [Accounts](#accounts)
- [Kingdoms saved online](#kingdoms-saved-online)
- [For the owner of the game](#for-the-owner-of-the-game)
- [All errors](#all-errors)

## What holds for every call

- Bodies are JSON objects in UTF-8, sent with `Content-Type: application/json`. Answers are JSON too, apart from pictures. A `204` has no body.
- Times are UTC, like `2026-12-28T19:22:37.886Z`.
- Unknown fields in a body are ignored.
- **Names and themes are plain text that anybody may have written. Show them with `textContent`, never as HTML.**
- Browsers may call from `https://pchochura.github.io`, `https://localhost` (the Android app) and `capacitor://localhost` (the iOS app). Any other origin gets `403 bad_origin`.
- Cookies are not used. Do not send `credentials`.

### Who is calling

| Header | Who | Where it comes from |
|---|---|---|
| none | anybody | |
| `Authorization: Device KEY` | a device without an account | The game makes the key once and keeps it, see below |
| `Authorization: Session TOKEN` | a player who signed in | [`POST /v1/account/session`](#post-v1accountsession) |
| `Authorization: Admin SECRET` | the owner of the game | Set on the server |

The key of a device is 32 random bytes in base64url, always 43 letters. Make it when it is first needed, and keep it in `localStorage`:

```js
const bytes = crypto.getRandomValues(new Uint8Array(32));
const key = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
```

Whoever has the key can change and remove what the device shared. The server stores only its hash, so a lost key cannot be brought back. Never show it or put it into a link.

### Errors

An error always looks like this. Decide by `error`, which never changes; `message` is English and meant for developers.

```json
{ "error": "bad_name", "message": "A name has 1 to 40 letters, and no links." }
```

Any call can give these: `400 bad_json`, `403 bad_origin`, `404 not_found`, `405 bad_method`, `413 too_large`, `415 not_json`, `429 too_many`, `500 broken`, `503 not_set_up`. The others stand with each call, and all of them [at the end](#all-errors).

### How much and how often

| | Limit |
|---|---|
| Reading (`GET`), for one internet address | 300 calls a minute, pictures included |
| Everything else, for one internet address | 30 calls a minute |
| Sharing a kingdom, for one internet address | 40 a day |
| Giving a bouquet, for one internet address | 300 a day |
| Reporting, for one internet address | 30 a day |
| Beginning to sign in, for one internet address | 100 a day |
| Kingdoms shared by one device or account | 20 |
| Kingdoms saved online in one account | 30 |
| Devices signed in to one account | 20, then the one whose session ends first is signed out |
| A save | 256 KB as JSON |
| A journal | 64 KB as JSON |
| A picture | 200 KB, 64 to 1600 pixels on a side |
| A name | 40 letters, counted like `string.length` |

Over a limit of time comes `429 too_many`, with the seconds to wait in the header `Retry-After`. A day ends at midnight UTC.

---

## World Fair

What everybody sees of a kingdom, called a **card** from here on:

```json
{
  "id": "Zk3v0mXo1eUq8bN2sT4yRw",
  "name": "Rosewood",
  "day": 125,
  "people": 212,
  "islands": 3,
  "start": "K7QP",
  "theme": "2026-W53",
  "flowers": 14,
  "picture": "/v1/fair/kingdoms/Zk3v0mXo1eUq8bN2sT4yRw/picture?v=1798485757886",
  "created": "2026-12-28T19:22:37.886Z",
  "changed": "2026-12-28T19:22:37.886Z"
}
```

- `day`, `people`, `islands` and `start` are counted by the server from the save. Whatever else is sent for them is ignored.
- `start` is `classic`, `isle`, `scattered`, `great` or `winter`, or the four letters of a random map.
- `theme` is the week whose theme it was made for, or `null`.
- `picture` is an address on this server, for an `<img>`. It changes when the kingdom changes.

### GET /v1/fair/kingdoms

A page of up to 24 cards. Nobody has to sign in.

| Parameter | |
|---|---|
| `sort` | `new` (when left out) or `flowers` |
| `theme` | Only kingdoms made for this week, for example `2026-W53` |
| `start` | Only kingdoms with this start: `classic`, or a map code like `K7QP` |
| `after` | `next` of the page before |

```sh
curl 'http://localhost:8797/v1/fair/kingdoms?sort=flowers&start=K7QP'
```

```json
{ "kingdoms": [ { "id": "Zk3v0mXo1eUq8bN2sT4yRw", "name": "Rosewood" } ], "next": "WzE0LDE3OTg0ODU3NTc4ODYsIlprM3YiXQ" }
```

(The cards are shortened here.) `next` is `null` on the last page. Keep `sort`, `theme` and `start` the same while turning pages. When flowers are given in between, a kingdom can come twice: leave out an `id` that is there already.

Errors: `400 bad_sort`, `400 bad_start`, `400 bad_page`.

### GET /v1/fair/kingdoms/:id

One kingdom to visit: its card, and `save` as the game made it.

```json
{ "id": "Zk3v0mXo1eUq8bN2sT4yRw", "name": "Rosewood", "day": 125, "save": { "version": 2, "day": 125, "figures": [] } }
```

**The server checks only the outline of a save. Always give `save` to `Game.check()` first, and show the kingdom only when that does not throw.** A visitor's game must never store it as the player's own.

Errors: `404 not_found`, also when the kingdom was hidden or removed.

### GET /v1/fair/kingdoms/:id/picture

The picture itself, as `image/jpeg`, `image/png` or `image/webp`. Browsers keep it for an hour.

### GET /v1/fair/calendar

The theme of this week and the map of this month.

```json
{
  "week": { "id": "2026-W53", "theme": { "en": "A town to stroll in", "pl": "Miasto na spacer" }, "ends": "2027-01-04T00:00:00.000Z" },
  "month": { "id": "2026-12", "start": "Y92M", "ends": "2027-01-01T00:00:00.000Z" }
}
```

A week begins on Monday. For everything made for the theme ask for `?theme=` with `week.id`, for all kingdoms on the map of the month for `?start=` with `month.start`. That finds every kingdom on this map, whenever it was begun. `month.start` is normally a map code, but the owner can also choose one of the fixed maps.

### POST /v1/fair/kingdoms

Shares a kingdom. **It is public at once**, so show the player the picture, the name and the facts before. As `Device` or `Session`: who is signed in shares for the account.

```js
const answer = await fetch(`${SERVER}/v1/fair/kingdoms`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Device ${key}` },
  body: JSON.stringify({ name: 'Rosewood', save: game, picture: canvas.toDataURL('image/jpeg', 0.8), theme: '2026-W53' }),
});
```

| Field | |
|---|---|
| `name` | 1 to 40 letters. No links, no invisible or control letters. Spaces around it are cut off |
| `save` | The save as an object, not as text |
| `picture` | What `canvas.toDataURL()` gives for JPEG, PNG or WebP |
| `theme` | May be left out. Otherwise `week.id` from the calendar, and only while that week lasts |

Answers `201` with the card.

A save can hold a second name that the player typed: that of the old kingdom across the sea, `save.old.name`. Visitors see it too, so show it before sharing, or take it out.

When no answer arrives, look at `GET /v1/fair/mine` before trying again, or the kingdom may be there twice.

Errors: `400 bad_name`, `400 bad_save`, `400 bad_picture`, `400 theme_over`, `401 no_device`, `401 no_session`, `409 full`.

### GET /v1/fair/mine

All kingdoms this device or account shared, newest first: `{ "kingdoms": [card, ...] }`. Each has one more field, `hidden`: `true` when the owner of the game took it out of the fair. As `Device` or `Session`.

After signing in, what the *device* shared still belongs to the device until it is [moved](#post-v1accountclaim).

### PATCH /v1/fair/kingdoms/:id

Changes one's own kingdom. Send only what changes: `name`, `save`, `picture`, `theme` (`null` takes it out of the theme). Flowers stay. As the `Device` or `Session` it belongs to.

```sh
curl -X PATCH http://localhost:8797/v1/fair/kingdoms/Zk3v0mXo1eUq8bN2sT4yRw \
  -H "Authorization: Device $KEY" -H 'Content-Type: application/json' -d '{ "name": "Rosewood by the sea" }'
```

Answers `200` with the card and `hidden`. Errors: like sharing, and `404 not_found` when it does not exist or belongs to somebody else.

### DELETE /v1/fair/kingdoms/:id

Removes one's own kingdom with its picture, flowers and reports. `204`, or `404 not_found`.

### PUT /v1/fair/kingdoms/:id/bouquet

Gives a bouquet: one for each kingdom and device. Giving it again changes nothing. Always as `Device`, also when the player is signed in.

```json
{ "flowers": 15, "given": true }
```

The server does not tell later whether a device gave one, so the game has to remember it. `DELETE` on the same address takes it back and answers with `"given": false`.

### POST /v1/fair/kingdoms/:id/report

Tells the owner of the game that something is wrong. As `Device`; reporting again only changes the reason.

```json
{ "reason": "name" }
```

`reason` is `name`, `picture` or `other`. `204`, or `400 bad_reason`. The kingdom stays visible until the owner decides.

---

## Accounts

### How signing in works

1. `POST /v1/account/begin` gives a `nonce` and a `proof`.
2. The game signs in with Google or Apple and passes them the `nonce`, exactly as it is. It must be the value that ends up in the token: when a plugin hashes the nonce by itself, turn that off. Ask for no name and no e-mail: they are not needed.
3. Google or Apple give an identity token. The game sends it with the `proof` to `POST /v1/account/session`.
4. The answer holds the session. Keep it like the key of a device.

The `proof` never goes to Google or Apple. All this has to happen within ten minutes, and works once.

Google and Apple are two different accounts, even for the same person.

### POST /v1/account/begin

No body. Answers `200`:

```json
{ "nonce": "Jw9r2vXj0m4aYb1kq8nT5sLh3cPd6eUf7gZi_oRxW-E", "proof": "pQ3nY8sVb2kLm5xRt7wZc1dFg4hJ6uAe9iOq0rTyU-s" }
```

### POST /v1/account/session

```json
{ "provider": "google", "token": "eyJhbGciOi...", "proof": "pQ3nY8sVb2kLm5xRt7wZc1dFg4hJ6uAe9iOq0rTyU-s" }
```

`provider` is `google` (the token is called `credential` or `idToken` there) or `apple` (`identityToken` or `id_token`). Answers `201`:

```json
{ "session": "qEa4cYQFUZy22eZYg7piSE4wI9610wWlJVHCqw8aX6w", "fresh": true }
```

`fresh` tells that the account was made just now. The session lasts 180 days and starts anew while it is used.

Errors: `400 bad_provider`, `400 bad_proof`, `401 bad_token` (not valid, too old, or used before: begin again), `503 provider_away`, `503 not_set_up`.

To try it without Google and Apple, `npm run try` also gives tokens: `await (await fetch('http://localhost:8798/?provider=google&player=anna&nonce=' + nonce)).text()`. Another `player` is another person.

### GET /v1/account

```json
{ "provider": "google", "created": "2026-12-28T19:22:37.886Z", "shared": 2, "saved": 5 }
```

This, and every other call with a session, gives `401 no_session` when the session has ended. Then forget it and offer to sign in again, but keep all kingdoms on the device.

### DELETE /v1/account/session

Signs this device out. `204`. `DELETE /v1/account/sessions` signs out every device.

### POST /v1/account/claim

Moves everything a device shared to the account, for example right after signing in.

```json
{ "device": "KEY OF THE DEVICE" }
```

Answers `{ "moved": 2 }`. From then on only the account can change those kingdoms. The device keeps its key, for bouquets. Error: `400 bad_device`.

### POST /v1/account/delete

Deletes the account at once: sessions, kingdoms saved online, and everything it shared, with pictures, flowers and reports. Ask the player before. What the *device* shared without moving it stays, so remove that on its own if the player wants it gone.

With Google send `{}`. With Apple let the player sign in once more, and send the authorization code from that within five minutes. The server uses it to take back the permission at Apple, which the App Store asks for:

```json
{ "apple": { "code": "c1a2b3...", "client": "com.pointlessgames.kingdomoflove", "redirect": "https://..." } }
```

`client` is the id the code was made for: the bundle id in the iOS app, the Services ID on the web. `redirect` only when signing in used one. Answers `200`:

```json
{ "appleRevoked": true }
```

The account is gone in any case. When `appleRevoked` is `false`, tell the player to remove the game in the settings of their Apple Account, under *Sign in with Apple*. With Google it is `null`.

---

## Kingdoms saved online

All of these need a `Session`. Each saved kingdom has a `version`, which goes up by one with every change. An **entry**:

```json
{
  "id": "h2Yx8kQmT0a5cVnE3rJwLg", "version": 7, "name": "Rosewood", "day": 125, "people": 212, "islands": 3, "start": "K7QP",
  "retired": false, "copyOf": null, "created": "2026-12-28T19:22:37.886Z", "changed": "2026-12-28T21:03:10.112Z"
}
```

### GET /v1/account/kingdoms

`{ "kingdoms": [entry, ...] }`, changed last first, without the saves.

### GET /v1/account/kingdoms/:id

The entry with `save` and `journal`. Give the save to `Game.check()` before playing it. Remember `id` and `version` with the kingdom on the device.

### POST /v1/account/kingdoms

Saves a kingdom online for the first time. Answers `201` with the entry, whose `version` is 1.

```json
{ "name": "Rosewood", "save": { "version": 2 }, "journal": [], "retired": false }
```

`name` may be empty and is only for the player: odd letters are taken out, and nothing is refused because of it. `journal` and `retired` may be left out. Sending exactly the same again gives the entry that is there already.

Errors: `400 bad_save`, `400 bad_journal`, `409 full`.

### PUT /v1/account/kingdoms/:id

Saves a newer state. The same body, and `version`: the one this device got last.

```json
{ "version": 7, "name": "Rosewood", "save": { "version": 2 }, "journal": [], "retired": false }
```

Three things can happen:

- **`200`** with the entry. Remember its new `version`.
- **`409 conflict`**: another device saved in between. Nothing was written over. What was sent is kept as a kingdom of its own:

  ```json
  {
    "error": "conflict", "message": "Another device played on. Both kingdoms are kept.",
    "current": { "id": "h2Yx8kQmT0a5cVnE3rJwLg", "version": 8, "day": 131 },
    "kept": { "id": "Uq7mB1zWc9sDf4gHj6kLpA", "version": 1, "day": 127, "copyOf": "h2Yx8kQmT0a5cVnE3rJwLg" }
  }
  ```

  (The entries are shortened here.) Go on under the `id` and `version` of `kept` on this device, so that nothing gets lost while the player has not chosen. Let them choose when it suits, and remove the other one if they want.
- **`404 not_found`**: it was removed on another device. Keep the kingdom on this one, and ask the player before saving it anew with `POST`.

There is also `409 full`, when there was a conflict but no room for a copy. Then nothing online has changed and the kingdom is only on the device: say so.

A call whose answer got lost can simply be sent again. Do not save after every click: once a day in the game at the most, and not more than about once a minute.

Errors also: `400 bad_version`, `400 bad_save`, `400 bad_journal`.

### DELETE /v1/account/kingdoms/:id?version=8

Removes a kingdom online, if `version` is still the newest. `204`, `404 not_found`, `400 bad_version`, or `409 conflict` with `current` when another device played on: then nothing was removed.

---

## For the owner of the game

All of these need `Authorization: Admin SECRET`; otherwise `401 no_admin`. They are easiest from a terminal, see [README.md](README.md#looking-after-the-fair).

| Call | |
|---|---|
| `GET /v1/admin/reports` | Up to 50 kingdoms that were reported and are still visible, most reports first: `{ "kingdoms": [card with "hidden" and "reports": { "name": 2, "picture": 0, "other": 1 }] }` |
| `GET /v1/admin/reports?hidden=true` | Up to 50 kingdoms that are hidden |
| `GET /v1/admin/kingdoms/:id` | Everything about one, hidden or not. `picture` is a `data:` address here, and `save` comes along |
| `PATCH /v1/admin/kingdoms/:id` | `{ "hidden": true }` takes it out of the fair, `false` puts it back. `204` |
| `DELETE /v1/admin/kingdoms/:id` | Removes it for good. `204` |
| `DELETE /v1/admin/kingdoms/:id/reports` | Nothing was wrong: forgets the reports. `204` |
| `GET /v1/admin/calendar` | What was chosen by hand: `{ "chosen": [{ "period": "2027-01", "start": "K7QP" }] }` |
| `PUT /v1/admin/calendar/2027-W02` | `{ "theme": { "en": "Snow", "pl": "Śnieg" } }`, up to 60 letters each. `204` |
| `PUT /v1/admin/calendar/2027-01` | `{ "start": "K7QP" }`, or a fixed map like `winter`. `204` |
| `DELETE /v1/admin/calendar/2027-01` | The calendar chooses again. `204` |

Errors: `400 bad_choice`, `400 bad_period`, `404 not_found`.

---

## All errors

| Status | `error` | What it means |
|---|---|---|
| 400 | `bad_json` | Not a JSON object in UTF-8 |
| 400 | `bad_name` | The name cannot be shown to everybody |
| 400 | `bad_save` | Not a save, or too long |
| 400 | `bad_journal` | Not a list, or too long |
| 400 | `bad_picture` | Not a real JPEG, PNG or WebP, or of the wrong size |
| 400 | `theme_over` | This is not the theme of the week (any more) |
| 400 | `bad_sort`, `bad_start`, `bad_page` | A parameter of the list is wrong. After `bad_page` begin with the first page |
| 400 | `bad_reason` | No such reason for a report |
| 400 | `bad_provider`, `bad_proof`, `bad_device`, `bad_version` | A mistake in the game |
| 400 | `bad_choice`, `bad_period` | For the owner only |
| 401 | `no_device`, `no_session`, `no_admin` | The header `Authorization` is missing or not valid |
| 401 | `bad_token` | Signing in did not work: begin again |
| 403 | `bad_origin` | The page is not one of the game |
| 404 | `not_found` | Not there, not visible, or somebody else's |
| 405 | `bad_method` | The header `Allow` says what is possible |
| 409 | `full` | No room for another kingdom |
| 409 | `conflict` | Another device was faster, see [above](#put-v1accountkingdomsid) |
| 413 | `too_large` | The whole call is too long |
| 415 | `not_json` | `Content-Type` is not `application/json` |
| 429 | `too_many` | Wait for as many seconds as `Retry-After` says |
| 500 | `broken` | A mistake in the server |
| 503 | `provider_away` | Google or Apple cannot be reached: try later |
| 503 | `not_set_up` | A key or id is missing on the server |

When there is no connection, or the provider's own limit is reached, the answer may not be JSON at all. The game has to go on playing then as it does without a server.
