# Publishing on the App Store

Two scripts, to be run in the `app/` folder on a Mac with Xcode. Neither submits anything for review: that button stays in App Store Connect.

```sh
./scripts/publish_testflight.sh --build --dry-run   # builds and signs, Apple checks it, nothing is uploaded
./scripts/publish_testflight.sh --build             # the same, and puts it on TestFlight
./scripts/publish_testflight.sh --app-store         # also chooses that build for the version in the App Store

./scripts/publish_appstore_listing.sh               # shows what would change
./scripts/publish_appstore_listing.sh --commit      # changes it, and replaces the pictures that are there
```

`--help` shows the other options. Apple takes each version only once, so raise `version` in `package.json` before every upload. Signing may make a certificate and a profile in the developer account, also with `--dry-run`.

## The listing

Name, description, promotional text (the short description) and release notes are those of Google Play, in [`../play-store/listing`](../play-store/listing). Only what Google does not have is in `listing/<language>/` here: `subtitle.txt` (30 characters), `keywords.txt` (100, with commas and no spaces) and `screenshots/`, 1320 × 2868 and in the order of their file names. `listing/header.png` (3840 × 1646) is shown at the top of the page and `listing/search.jpg` (3840 × 2560) in search results, from iOS 27 on and in every language. How to take new pictures stands in [the README of the film](../../../kingdom-of-love-3d/film/README.md#the-pictures-for-the-stores).

The script also sets the category, the privacy policy and the support address. It changes the version that is open in App Store Connect, or opens a new one that waits for you to release it. The icon comes from the app itself.

Apple takes no links to YouTube, only a video file of 15 to 30 seconds. Put it here as `listing/preview.mp4`, which git ignores because of its size. Apple works on a new video for a while, up to a day; run the script once more after that, which chooses the still picture shown before it plays. Without the file, the video that Apple has stays. [The README of the film](../../../kingdom-of-love-3d/film/README.md#the-preview-for-the-app-store) tells how to make it.

Apple shows no release notes for the very first version, so they are left out there.

## Once: the key

1. In [App Store Connect](https://appstoreconnect.apple.com), open *Users and Access > Integrations > App Store Connect API* and make a **team key** with the role **Admin**. Apple signs in the cloud, and with a smaller role that is refused; for the listing alone, *App Manager* is enough.
2. Download the `.p8` file. Apple gives it out only once.
3. Next to it, make a file `app-store.json`:

   ```json
   { "keyId": "ABC123DEFG", "issuerId": "00000000-0000-0000-0000-000000000000", "privateKey": "AuthKey_ABC123DEFG.p8" }
   ```

   The issuer id stands above the list of keys.
4. Point `APP_STORE_KEY` or `-c` to that file, or save it as `scripts/app-store/key.json`. Keep both files out of the repository: whoever has them can change everything in the account.

## Once: what only App Store Connect can do

- Under *TestFlight*, a group for internal testing with automatic distribution. It then gets every build by itself. Testers from outside need a short review by Apple.
- Price and availability, copyright, age rating, whether you are a trader in the EU, and contact details for the review
- *App Privacy*, with the answers below
- Agreements, when Apple has new ones

| Under *App Privacy* | Answer while nobody can sign in on iPhones |
|---|---|
| Data collected | *Identifiers > User ID* (the random key of the device) and *User Content > Gameplay Content* (kingdoms shown at the World Fair, with their names and pictures) |
| Used for | *App Functionality* only |
| Linked to the player | Yes |
| Used for tracking | No |

The World Fair sends these only when a player uses it, but it does send them, so "Data not collected" would be wrong. [`PrivacyInfo.xcprivacy`](../../ios/App/App/PrivacyInfo.xcprivacy) says the same inside the app: change both together. You confirm the answers, so check them against the questions as Apple asks them.

Under *Age Rating*, simulated gambling is "None": nobody can bet in the iPhone app. Apple [takes apps with bets only from companies](https://developer.apple.com/app-store/review/guidelines/#data-collection-and-storage), even when the money is that of a game, so a juggler stands in for the gambler there, see `JUGGLER` in [`visitors.js`](../../../kingdom-of-love-3d/js/rules/game/visitors.js). There is fantasy violence (raids and wars), and there is wine.

For the review, mention that the game can be played in full without an account or a connection, and that kingdoms at the World Fair can be reported and are taken down by you. Apple asks [apps with content of players](https://developer.apple.com/app-store/review/guidelines/#user-generated-content) for a filter, a way to report, a way to block whoever misbehaves, and a contact address.
