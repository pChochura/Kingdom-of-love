# Publishing on Google Play

`../publish_internal.sh` builds the app and puts it on Google Play, on the internal testing track by default. Run it in the `app/` folder:

```sh
./scripts/publish_internal.sh --build --dry-run   # Google Play checks it, nothing is published
./scripts/publish_internal.sh --build             # publishes
./scripts/publish_internal.sh --help              # the other options
```

Google Play takes each version only once, so raise `version` in `package.json` before every upload. The release notes are in `listing/<language>/release_notes.txt`, at most 500 characters each.

## The store listing

The texts and pictures are in `listing/<language>/`: name (30 characters), short description (80), full description (4,000), icon, feature graphic, phone screenshots, in the order of their file names, and the address of the video on YouTube.

```sh
./scripts/publish_listing.sh            # Google Play checks it, nothing changes
./scripts/publish_listing.sh --commit   # publishes, and replaces the pictures that are there
```

`--skip-images` sends only the texts, `--contact-email` sets the address shown in the store.

## Once, before the first upload

### 1. The app in Play Console

1. In [Play Console](https://play.google.com/console/), choose *Create app*.
2. Build the bundle with `npm run sync && cd android && ./gradlew bundleRelease`. It is then in `android/app/build/outputs/bundle/release/`.
3. Under *Test and release > Testing > Internal testing*, create a release and **choose the signing key before uploading** (see below).
4. Upload the bundle by hand. Google only lets the script in after a first manual upload. From then on the package name `com.pointlessgames.kingdomoflove` cannot change.

**The signing key.** By default Google makes a new key for the app. The copy from Google Play and the APK from GitHub are then signed differently, and a phone cannot update one with the other: players would have to remove the app, and their kingdoms with it. To avoid that, choose to use your own key and give Google `release.jks` the way Play Console describes. This is hard to change later.

### 2. Access for the script

1. In [Google Cloud Console](https://console.cloud.google.com/), turn on the *Google Play Android Developer API*, create a service account and download a JSON key for it. A service account that already publishes another of your apps works too.
2. In Play Console, under *Users and permissions*, invite the service account's email address and let it release this app to testing tracks (and to production, if you want that from the script).
3. Save the key as `scripts/play-store/service-account.json`, or point `PLAY_SERVICE_ACCOUNT_KEY` or `-c` to it. It must not get into the repository; `.gitignore` leaves it out.

### 3. What only Play Console can do

- Testers for the internal track
- *App content*, with the answers below
- Category: *Game*, *Simulation*, and the contact email address, which is public in the store
- Newer personal developer accounts need a closed test with 12 testers for 14 days before production

| Under *App content* | Answer |
|---|---|
| Privacy policy | <https://pchochura.github.io/Kingdom-of-love/privacy/> (the page is in [`privacy/`](../../../privacy)) |
| Ads | No |
| App access | Everything is available without signing in |
| Data safety | The app does not collect or share any user data |
| Content rating | A game. Raids and invasions between kingdoms, shown as toy-like figures without blood; no gambling, no purchases, no contact between players |
| Target audience | 13 and older is the simplest. Including children adds Google's Families rules and a review |
| Government, financial, health, news | No |

Check the answers against the questions as Google asks them: you confirm them, and they have to stay true when the game changes. Adding ads or purchases changes the answers on ads, data safety and content rating, and the privacy policy.

The table is right as long as `SERVER` in [`js/online/config.js`](../../../kingdom-of-love-3d/js/online/config.js) is empty. A version with the World Fair or signing in needs other answers, before it is published:

| Under *App content* | Answer with the server |
|---|---|
| App access | Everything can be played without signing in. Signing in only saves kingdoms online |
| Data safety, collected | *User IDs* (the number from Google or Apple, and the random key of the device) and *Other user-generated content* (shared and saved kingdoms with their names), for *App functionality*, by the player's choice. Encrypted on the way. Players can ask for deletion |
| Data safety, shared | Check Google's definition: a kingdom at the fair can be seen by everyone, because the player chose to show it |
| Deleting the account | In the game: *Online kingdoms > Leave the account > Delete the account*. The page to name: <https://pchochura.github.io/Kingdom-of-love/privacy/#delete> |
| Content rating | Players can show kingdoms with a name to others, and report them. They cannot write to each other |
| Target audience | Children under 13 bring more rules for accounts and shared content |

Until the app has been published once, Google may accept only drafts from the script: add `--status draft` and finish the release in Play Console.
