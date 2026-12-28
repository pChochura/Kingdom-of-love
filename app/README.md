# Kingdom of Love as an app

The game from [`../kingdom-of-love-3d`](../kingdom-of-love-3d) packed as an app for Android and iOS with [Capacitor](https://capacitorjs.com). Everything it needs is inside, so it plays without a connection from the first start.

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

This opens the project in Xcode. Choose your team under *Signing & Capabilities*, connect the iPhone, choose it at the top and press Run. With a free Apple account the app stops opening after 7 days and has to be run from Xcode again. TestFlight and the App Store need the paid Apple Developer Program.

## Kingdoms

The app keeps its own kingdoms, apart from those in a browser. To bring one over, use *Move to another browser* in the game's menu, copy the link, and paste it at the same place in the app.

*Show your kingdom* shares a picture and a link to look around. The web view of Android has no share sheet, so the app uses the plugins `@capacitor/share` and, for the picture, `@capacitor/filesystem`. The links lead to the website, so publish the game there before an app that makes new kinds of links.
