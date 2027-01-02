# The promo film

A virtual camera in the real game: 1080 × 1920, 60 pictures a second, 52.8 seconds. The film opens the game on a local server, which adds what the camera needs to the files it serves. The files on disk stay as they are, and the apps leave this folder out.

## Render it

You need a Mac (the browser is started with Metal), Node 24, `ffmpeg` and an internet connection (three.js and the fonts are loaded from the web). Run everything in `kingdom-of-love-3d`.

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
