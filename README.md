![Kingdom of Love: a spring island full of houses, fields and trees, with other islands behind it](docs/images/banner.jpg)

# Kingdom of Love

A cosy, turn-based city builder. Place houses, trees, mills and churches on a small island, earn money every day, and keep your people's love from running out. Grow from a hamlet into a kingdom of islands, and win over two rivals by trade, friendship or war.

**[▶ Play it now in your browser](https://pchochura.github.io/Kingdom-of-love/)**

The game is made with JavaScript and three.js. Everything stands at the top of this repository:

| Where | What |
|---|---|
| [`index.html`](index.html), [`js/`](js), [`styles/`](styles), [`icons/`](icons) | The game |
| [`app/`](app) | The game as an app for Android and iOS, and what the stores need |
| [`server/`](server) | The server for the World Fair and for kingdoms saved online |
| [`film/`](film) | The Studio, the promo film and the pictures for the stores |
| [`sim/`](sim), [`tests/`](tests) | Kingdoms that play themselves, and the checks |
| [`privacy/`](privacy), [`docs/`](docs) | The privacy policy, and the pictures on this page |
| [`kingdom-of-love-3d/`](kingdom-of-love-3d) | Only a page that keeps the old address of the game working |
| [`old/`](old) | The 2019 original for Android, made with Java and libGDX |

![A grown kingdom on day 125, with the kingdom's money, people and love on the left](docs/images/play.jpg)

## Play

The quickest way is to [play it online](https://pchochura.github.io/Kingdom-of-love/).

The game speaks English and Polish (*gra jest też po polsku*). It starts in the language of your browser, and you can change it on the title screen or in the menu while you play.

To install it on a phone, open that page and then:

- **Android (Chrome):** menu, then *Add to Home screen* or *Install app*
- **iPhone and iPad (Safari):** Share, then *Add to Home Screen*

After the first visit it also starts without a connection.

There is also a real Android app: download the APK from the [latest release](https://github.com/pChochura/Kingdom-of-love/releases/latest) and open it on the phone. [`app/README.md`](app/README.md) explains how to build it, and the iOS app.

To run your own copy, there is nothing to install or build. The browser only needs the files from a web server, and any will do:

```sh
git clone https://github.com/pChochura/Kingdom-of-love.git
cd Kingdom-of-love
npm start              # or, without Node: python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. Opening `index.html` as a file does not work, because browsers do not load JavaScript modules that way.

You need a browser with WebGL 2, and an internet connection for the first visit: three.js and the fonts come from a CDN. The game saves itself in the browser. To go on in another browser or on another device, choose *Move to another browser* on the start screen: it makes a link that holds your whole kingdom. You can have several kingdoms: a new one never deletes the others, they wait under *Saved kingdoms*.

## What is in it

**Plan first, then build.** A tap puts a blue plan on the map and shows what it would reach and earn. Money is spent only when you confirm.

![A blue, see-through sawmill among trees, with what each neighbour would add](docs/images/plan.jpg)

**Goods on the road.** Paved roads and cart roads carry goods, so a sawmill does not have to stand among its trees. Walnut wood pays double, clover feeds the bees in summer, a carpenter's furniture sells through the market, and pigs find truffles under walnut trees.

![A cart road that brings wood from walnut trees to a sawmill](docs/images/goods.jpg)

**A choice at level 4.** On Normal and Hard, 21 buildings can become one of two things, for good. Should a sawmill look after its trees, or cut faster?

![The choice between Careful foresters and Big saws for a sawmill](docs/images/choice.jpg)

**Four seasons, day and night.** Spring helps plants grow, summer fills the inns, autumn brings the harvest, and nothing grows by itself in winter.

![The same town in spring, summer, autumn, winter and at night](docs/images/seasons.jpg)

**And more:**

- Three islands to settle, each with something only it can produce, and ships to trade with
- Two rival kingdoms to trade with, befriend or fight
- Days that go from morning to evening at the pace you play, mist on some mornings, and dolphins
- Villagers who walk around and do chores, visitors with offers, and wishes to grant
- A matchmaker who shows new players around, and a “How to play” in the menu with small example towns that show what helps what
- A Town of the Day after your first win: ten days, one goal, the same for everyone
- Four difficulties, from Peaceful (no raids) to Hard (your home island can fall)
- More than 40 things to build, all modelled in code

![The build menu](docs/images/build.jpg)

The layout also adapts to phones:

![The title, the kingdom and the build menu on a phone-sized screen](docs/images/phone.jpg)

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Move the map | Drag | Drag with one finger |
| Turn the map | Drag with the right button | Turn two fingers |
| Zoom | Wheel | Pinch |
| See all islands, then go to one | Zoom all the way out or press the map button, then click an island | Pinch all the way out, then tap an island |
| Select or plan | Click | Tap |
| Plan a row of roads, canals, walls, sprinklers or plants | Shift and drag | Hold, then drag |
| Move a plan, then build it | Arrow keys, then Enter | Tap another tile, then the button |
| Undo | Ctrl+Z or Cmd+Z | Undo button |
| Cancel | Escape | Cancel button |
| Press a button of the game | Its letter: hold Shift or Alt (Option on a Mac) to see the letters, and change them in the menu under *Keyboard shortcuts* | Tap it |

All prices, incomes and ranks are in the [rules](RULES.md).

## Inside the game

The files in `js/` are plain ES modules, in folders by what they do. The rules know nothing about the drawing:

- **`rules/`:** `kingdom.js` (every kingdom, in parts in `kingdom/`), `game.js` (the player, in parts in `game/`), `rivals.js` (the rivals), and a file for each part of the game, such as `storm.js` or `weather.js`. `land/` holds the islands, `daily/` the Town of the Day
- **`world/`:** what is drawn: `world.js` puts together the parts in `land/`, `sea/` and `sky/`; `figures.js`, `people.js`, `ground.js` and more. `battle/` shows battles, `models/` holds the buildings, made from the primitives in `kit.js`
- **`ui/`:** `ui.js` puts together the parts: `board/` (the board and the buttons around the view), `map/` (building, the menu of a figure, signs, and `tools.js`: what the player does on the map), `pages/` and `news/`. `dom.js` and `pieces.js` hold what they are made of, `keys.js` the shortcuts
- **`saves/`:** the kingdoms in this browser, the links that carry them, and which kingdom the page shows
- **`online/`:** the server, signing in, saving online and the World Fair
- **`sound/`:** `sound.js` makes every sound in code, without audio files; `voices.js` holds what buildings, animals and the weather sound like, `ambience.js` decides which of it is heard
- **`language/`:** `lang.js` translates, `pl/` holds the Polish texts by subject, and `pl.js` joins them
- **`page/`:** joins them: the scene, the camera and the map, the kingdom being played, the night, what the player can ask for (`orders.js`) and the loop that draws every picture (`frames.js`)
- **`main.js`** puts the parts of `page/` together and starts them. `trouble.js` keeps the picture going after a mistake and tells the player when it cannot

`styles/` holds a style sheet for each part of the screen, `phone.css` what is different on a small one. `index.html` names them in the order that counts.

Which folder may use which is written in `tests/imports.test.mjs`, and checked.

The game needs no tools, but the checks do: [Node](https://nodejs.org) 24 or newer. They also run on GitHub for every push.

```sh
npm install
npm run check          # looks for mistakes in the code, then plays some kingdoms and compares every day with before
npx playwright install --only-shell chromium   # once, for the next one
npm run test:browser   # plays a little in a real browser
npm run golden         # only after a change of the rules that was meant: writes down the new results
```

The app and the server have packages of their own, and run from here as well:

```sh
npm run app:install      # once, then app:android or app:ios
npm run server:install   # once, then server:test or server:try
npm run studio           # films shots of your own, see film/README.md
```

## The 2019 original

The Android game that started it all. It stands in [`old/`](old). It is a Gradle project (libGDX 1.9.9, Android 4.4 or newer), and a built [APK](old/android/release/android-release.apk) is in the repository.
