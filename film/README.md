# The promo film

A virtual camera in the real game: 1080 × 1920, 60 pictures a second, 52.8 seconds. The film opens the game on a local server, which adds what the camera needs to the files it serves. The files on disk stay as they are, and the apps leave this folder out.

## Render it

You need a Mac (the browser is started with Metal), Node 24, `ffmpeg` and an internet connection (three.js and the fonts are loaded from the web). Run everything in the root of the repository.

1. Install, once:

   ```sh
   npm ci
   npx playwright install chromium
   ```

2. Get the save of the town as `kingdom.json`. It is not in the repository. In the browser where you play that town, open the console on the game's page, run this, and paste the result into the file:

   ```js
   copy(localStorage.getItem('kingdom-of-love'))
   ```

   The film is written for one particular town. Another one may have buildings where the film wants to put its own, so look at some pictures first, see below.

3. Record, then add the music. Recording takes a few minutes:

   ```sh
   node film/record.mjs kingdom.json out
   node film/cut.mjs kingdom.json out out/film.mp4
   ```

   The film is `out/film.mp4`, about 140 MB. Do not commit `out` or `kingdom.json`.

## The edition for Google Play

With `--store` after both commands, the film opens with the title over the finished city, ends with other words below the title, and is never black. It is 2.4 seconds longer. Use a folder of its own:

```sh
node film/record.mjs kingdom.json out-store --store
node film/cut.mjs kingdom.json out-store out-store/film.mp4 --store
```

The words and the length of the opening are in `EDITIONS` in `shots.js`. With `--look`, the seconds of the opening are those before 0, from -2.4.

## The Studio: shots of your own

Fly through the game, keep points, and the camera goes from one to the next. After step 1 above:

```sh
npm run studio                  # the town of the film, from film/kingdom.json, or a new island without it
npm run studio -- my-town.json  # another kingdom
```

It opens in your browser. Only this command adds the Studio: the website and the apps have no trace of it in the game. It works on a copy of the kingdom and cannot reach the server of the game.

1. Fly with `W A S D`, `Q E` and the mouse. `K` keeps where you are as a point. Fly on and press `K` again.
2. `Space` plays the shot, and `V` changes between its camera and the free one. From the free one you see the way of the camera: click a point and pull its arrows.
3. Pull the numbers below to change the seconds. With Shift, all later points go along.
4. Choose the season, the weather, the time and the shape of the picture on the right. *Choose a spot* keeps the camera turned to one place all the way.
5. *Make the film* writes an mp4 into `film/out/`, *Picture of this view* a png. A second of film takes about six seconds at 1080 × 1920, and longer in the large size.

*Save* writes the shot into `film/shots/`, and these files may be committed. *Kingdom…* takes the link of *Move to another browser* from the game. All keys are listed under *Keys*.

In the finished film the villagers may walk another way than they did in the Studio. Camera, weather and light are the same.

## Try a change

Take single pictures at some seconds of the film. They land in `out` as `at-26.60.jpg` and so on:

```sh
node film/record.mjs kingdom.json out --look 5 22.3 26.6 40
```

Or look around for a good place, away from the script. This writes `place-0.png`, and one more for every further view:

```sh
node film/still.mjs kingdom.json place.png '{"x":0,"z":0,"far":12,"high":1.1,"yaw":0.5}'
```

`x`, `y`, `z` is the spot looked at, with the heart monument at 0, 0 and `z` growing towards the south. `far` is the distance, `high` goes from 0, straight from above, to 1.57, along the ground, and `yaw` is the side it is seen from.

## The pictures for the stores

The same town and islands, as eight pictures for Google Play and the App Store, in English and Polish. They show the game with its interface. It takes under a minute:

```sh
node film/pictures.mjs kingdom.json out               # all of them
node film/pictures.mjs kingdom.json out 3-treehouse   # only this one
```

The script also takes `header.png` and `search.jpg` for the App Store, which go into `app/scripts/app-store/listing/`.

The others land in `out/<store>/<language>/`. From there they go into `app/scripts/play-store/listing/<language>/phoneScreenshots/` and `app/scripts/app-store/listing/<language>/screenshots/`.

## The preview for the App Store

Apple wants at most 30 seconds, in the shape of an iPhone. This records the town growing, five of the wonders and the title once more in that shape, and cuts them to the music, 28.8 seconds in all:

```sh
node film/preview.mjs kingdom.json out          # out/preview.mp4
node film/preview.mjs kingdom.json out --look   # only a picture of each part
```

It goes to `app/scripts/app-store/listing/preview.mp4`.

## The icon

A small village that is built only for this picture, from the models, the villagers and the light of the game. It needs no save:

```sh
node film/icon.mjs out
```

| Picture | Where it is used |
| --- | --- |
| `icon-plain.png`, 1024 pixels | The icon for iOS and, made smaller, those in `icons/` and in the listing on Google Play |
| `icon-wide.png`, 1296 pixels | `app/android/app/src/main/res/drawable-nodpi/icon.png`, at 432 pixels. It shows more on every side, because Android cuts the icon into its own shapes |
| `icon-framed.png`, 1024 pixels | With a white frame, for anywhere else |

The script does not replace the icons. `icon-192.png` and `icon-512.png` in `icons/` also have round corners.

## What is where

| File | What it does |
| --- | --- |
| `shots.js` | The script: the camera, the timing, seasons, weather and light, and the words in the bubbles |
| `city.js` | The city, and how it grows from a few houses |
| `islands.js` | The seven islands with the wonders |
| `score.js` | The music and the sounds |
| `director.js` | The camera itself, and everything it can ask of the game |
| `film.css` | How the bubbles and the title look in the film |
| `set.mjs` | The browser, and its clock that only moves when the film asks for the next picture |
| `record.mjs` | Records the two passes: the wonders melt from one into the other |
| `cut.mjs` | Puts the passes and the music together |
| `pictures.mjs` | The pictures for the stores |
| `preview.mjs` | The preview for the App Store |
| `still.mjs` | Single pictures from anywhere |
| `icon.mjs`, `icon-scene.js` | The icon, and the village on it |
| `studio.mjs` | The server of the Studio |
| `shoot.mjs` | Films a shot of the Studio |
| `studio/` | The Studio in the page: `shot.js` is where the camera is at any second, `stage.js` the world of a shot, `fly.js` the free camera, `marks.js` its way drawn in 3D, `studio.js` the panel and the seconds |
