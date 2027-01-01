# Kingdom of Love as an app

The game from [`../kingdom-of-love-3d`](../kingdom-of-love-3d) packed as an app for Android and iOS with [Capacitor](https://capacitorjs.com). Everything it needs is inside, so it plays without a connection from the first start. Only the World Fair and online kingdoms [need one](#the-world-fair-and-signing-in).

You need Node 24 or newer. Then, in this folder:

```sh
npm ci
```

After any change to the game, build the app again; `build.mjs` copies the game into it. Before giving out a new version, raise `version` in `package.json`.

## Android

You need the Android SDK and JDK 21 (`JAVA_HOME` has to point to it).

```sh
npm run android
```

The app is then in `android/app/build/outputs/apk/release/`. Copy the APK to a phone (Android 8 or newer) and open it there. The phone asks once to allow installing from that place.

To publish on Google Play, see [`scripts/play-store/README.md`](scripts/play-store/README.md).

### The signing key

Android only installs an update when it is signed with the same key as the version before. Without a key the APK is unsigned and phones refuse it. Make one once:

```sh
keytool -genkeypair -keystore release.jks -alias kingdom -keyalg RSA -keysize 4096 -validity 10000
```

and describe it in a file called `keystore.properties` next to it:

```properties
storeFile=/full/path/to/release.jks
storePassword=…
keyAlias=kingdom
keyPassword=…
```

Point `KINGDOM_KEYSTORE` to that file, or put it in `android/`. Keep both files out of the repository and back them up: with the key lost, players would have to remove the app, and their kingdoms with it, to get an update.

## iOS

You need a Mac with Xcode. The app runs on iOS 16 or newer.

```sh
npm run ios
```

This opens the project in Xcode. Choose your team under *Signing & Capabilities*, connect the iPhone, choose it at the top and press Run. With a free Apple account the app stops opening after 7 days and has to be run from Xcode again. TestFlight and the App Store need the paid Apple Developer Program, see [`scripts/app-store/README.md`](scripts/app-store/README.md).

The app is for iPhones. iPads run it as well, in the size of an iPhone. A version made for iPads needs `TARGETED_DEVICE_FAMILY = "1,2"`, pictures of its own for the App Store, and can hardly be taken back once it is out.

## Kingdoms

The app keeps its own kingdoms, apart from those in a browser. To bring one over, use *Move to another browser* in the game's menu, copy the link, and paste it at the same place in the app.

*Show your kingdom* shares a picture and a link to look around. The web view of Android has no share sheet, so the app uses the plugins `@capacitor/share` and, for the picture, `@capacitor/filesystem`. The links lead to the website, so publish the game there before an app that makes new kinds of links.

## The World Fair and signing in

Both are switched on, signing in only with Google. [`js/online/config.js`](../kingdom-of-love-3d/js/online/config.js) says where the server is and how players sign in, for the website and the apps. While `SERVER` is empty, nothing of them shows and nothing is sent. None of the values is secret. After a change, publish the website and build the apps again.

| In `config.js` | What it is | Without it |
|---|---|---|
| `SERVER` | `https://REFERENCE.supabase.co/functions/v1/kingdom`, without a slash at the end | No World Fair and no accounts |
| `GOOGLE_WEB` | Google client id of the type *Web* | No Google in browsers and on Android |
| `GOOGLE_IOS` | Google client id of the type *iOS* | No Google on iPhones |
| `APPLE_WEB` | Apple Services ID | No Apple in browsers and on Android |
| `APPLE_IOS` | The bundle id, `com.pointlessgames.kingdomoflove` | No Apple on iPhones |

How to set up the server and get the ids stands in [`../server/README.md`](../server/README.md#setting-it-up). The same ids have to be in `GOOGLE_CLIENT_IDS` and `APPLE_CLIENT_IDS` there. With `SERVER` alone, the World Fair works and nobody can sign in. That is a good first step, as it needs neither Google nor Apple.

**The App Store** asks an app that signs in with Google to offer [another way that protects privacy as well](https://developer.apple.com/app-store/review/guidelines/#login-services). Sign in with Apple does, so set both or neither for the iPhone.

### Google

- *Web*: the origin `https://pchochura.github.io`. A return address is not needed. To try it on your computer, add `http://localhost` and `http://localhost:8000`.
- *Android*: nothing goes into `config.js`, but the client id with the package name and the SHA-1 of the signing key has to exist in the same project. Make one for each key: yours for the APK and, if Google Play signs with its own, that one too.
- *iOS*: Google comes back to the app through an address of its own, the client id turned around. In Xcode, under *Info > URL Types*, add `com.googleusercontent.apps.…` with the part of your id that stands before `.apps.googleusercontent.com`.

### Apple

- *iPhone*: in Xcode, under *Signing & Capabilities*, add *Sign in with Apple*. It needs the paid Apple Developer Program, so it is not in the project yet: with a free account the app could no longer be put on a phone. The script for TestFlight then has to sign the archive too; it stops and says so.
- *Browsers and Android*: give the Services ID the domain `pchochura.github.io` and this return address, exactly as in `APPLE_RETURN`:

  `https://pchochura.github.io/Kingdom-of-love/kingdom-of-love-3d/apple.html`

  Android has no sign-in of Apple, so Apple's page opens in a tab of the browser. It comes back to [`apple.html`](../kingdom-of-love-3d/apple.html) on the website, which hands the answer to the app through `com.pointlessgames.kingdomoflove://apple`. The answer is of no use to anyone else: the server also wants a proof that never leaves the game. Publish the website before the app.

### Before switching it on for everyone

- Try signing in, saving on two devices and deleting the account on a real phone of each kind and in a browser. The tests on a computer only play Google and Apple.
- Change the answers in Play Console, see [`scripts/play-store/README.md`](scripts/play-store/README.md), and *App Privacy* in App Store Connect.
- The [privacy policy](../privacy/index.html) covers both states already. Look at its date.
- Somebody has to look at the reports, see [Looking after the fair](../server/README.md#looking-after-the-fair).
