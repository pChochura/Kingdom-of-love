# Rules

Build anywhere on your island, press Next day, keep love above 0. The numbers live in `js/rules/kingdom/types.js` (buildings and plants), `js/rules/kingdom/balance.js` (ranks, seasons, love) and `js/rules/game.js` (the player's); the rivals think in `js/rules/rivals.js`. Love is a percentage, and "around" means the 8 tiles next to a figure.

## Ranks

Population raises your rank. Ranks are never lost. "Not falling" means that the coming night does not lower love, with everything that counts that night: the [limit of a night](#money-and-love) and people who fix up homes.

| Rank | Needs | Bonus | Unlocks |
|---|---|---|---|
| Hamlet | start with $90 | | House, Tree, Road, Well, Sawmill |
| Village | 8 people | $60 | Wheat, Mill, Conifer, Fishery, Nursery. Visitors begin to come |
| Town | 20 people | $200 | Weather station, Pond, Canal, Sprinkler, Paved road, Granary, Farm, Pasture, Apiary, Clover, Wildflowers, Cherry, Harbour |
| City | 40 people | $600 | Church, Library, Market, Inn, Cart road, Stable, Walnut, Heather, Carpenter, Weaver, Shepherd hut, Lighthouse, Plaza, Barracks, Watchtower, Wall, Bank. The rivals wake |
| Kingdom of Love (win) | 80 people, 80% love, not falling | $1,000 | Great oak, Guildhall |
| Isles of Love (win) | 140 people, 85% love, not falling, all 3 islands | $3,000 | |
| Crown of Hearts (win) | 280 people, 85% love, not falling, 3 islands, both rivals allied, joined or conquered, and the Great Wedding. A rival joins with all its people at 100 admiration, but admiration stops at 60 until you rule the Isles of Love | | |

These are the numbers of the classic map. Other maps ask for more or fewer people and islands, see [Maps](#maps).

## Money and love

- **Mood.** Love sets income: ×1.25 from 75%, ×1 from 40%, ×0.75 from 20%, ×0.5 below that.
- **People** cost 0.43% love a day each, and 0.0155% more for every person above 50: 80 people cost 0.9% each, 140 people 1.8%, and it never gets more than 2.1%. The town of a rival that joined you is counted by itself, so it does not crowd yours.
- **Fading.** The more of the love people need is missing, the faster it fades: by at most 5% a night, and 10% more times the share that is missing. With a tenth missing that is 6%, with half 10%, with everything 15%. So full love lasts two seasons when hardly anything is missing, and about a week when nobody cares at all, in a town of any size. A town that misses less than its limit loses only what is missing. The rivals lose at most 6%.
- **Homes.** People live in houses, at landings and at the monument, and work everywhere else: no building has both. Every level of a house or landing brings more people. The rivals go by the same rule. In kingdoms from before this rule nobody is lost: whoever lived in a church, granary, sawmill or mill and finds no room lodges in the houses (`lodgers` in the save).
- **The monument** earns $24 a day, so that the first days need little waiting.
- **Copies get dearer.** Every copy you own makes the next one 14% dearer, plants 5%, pastures and sprinklers 7%, landmarks 50%. Roads, canals and walls keep their price. Plants that came by themselves do not count.
- **Upgrades** are priced at eight to twelve days of what they add in a normal place for that level. What is not money counts as $20 a day for 1% love a day, and $4 a day for a person.
- **Destroying** gives back half of what you paid for that very figure.
- **Moving** costs a twentieth of what it takes to build a figure up to its level, at least $5. It keeps its level and life. The new place follows the same rules as building. The monument and the landings stay.
- **Swapping.** Choosing a tile with another building or plant as the new place makes the two trade places, when each may stand where the other one did. That costs as much as doing it by hand over a free tile: the cheaper one moves twice, the other one once. One undo takes it back.
- **Undo** takes back building, upgrading, destroying and moving of the same day, with every reward they brought. Anything else you do, and the next day, make them final.
- **Where.** Any free tile of your island will do, and of every island you have settled or won. The grass turns into trodden ground around what you build, but that is only its look. The rivals still build beside what they have, and nurseries and farms only sow beside something.
- **Plans.** Choosing something to build shows nothing on the map. A tap on a tile puts a blue plan there, and only the button beside the plan spends money. A large building goes over the tile that was tapped if there is room, turned the other way round if only that fits, else to the free place nearest to it on that island. Where the island has no room at all its plan is shown in red, with the tiles that stand in the way marked red on the ground, so that its size can be seen anywhere. Roads, canals, walls, sprinklers, trees, conifers and wheat can be planned many at a time.
- **Raising trees.** Trees of any kind can be chosen many at a time, with the same gestures, and go up one level each, or straight to the highest level they can reach, for the usual price of every level. They stay chosen, so they can be raised again. Trees at the highest level or without a good enough forester are marked and skipped. If the money runs short, the ones chosen first go up; on the way to the top the lowest go first. One undo takes back all of them. Buildings go up one at a time.
- **Saving up.** You can save for one upgrade or one building. It only counts and tells you when the money is there; it sets nothing aside. Tapping an upgrade that is too dear starts it, a second tap ends it.
- **What next?** names up to three things that pay for themselves soonest, or that bring the most love when it is running out.
- **Gardeners.** When you switch them on, plants you had planted and that withered are planted again the same night, at level 1 and the usual price, as long as there is money. That brings no love at once, as planting by hand does. While there is money for it, the bell says nothing about plants that wither; a raised tree that will start small again is still marked in the list of all buildings. On a phone the bell shows only for what is urgent; everything else it knows is on the open board.
- **Jobs.** Workplaces need people, who come from anywhere in the kingdom. Soldiers do not work. With fewer people than jobs some places are short, see [who works where](#who-works-where). Jobs by level: sawmill 1, 1, 2, 2, 3, 3, 4, 4; mill 1, 1, 1, 2, 2, 2, 3, 3; granary, church and library 1, and 2 from level 5.

### Who works where

While there are people for every job, everybody works and nothing here matters. With too few, jobs are filled in this order, and ties go by the place on the map, so the same town always has the same crews:

1. Places the player marked **Staff first**, a button in the menu of a building that shows while people are short.
2. Places that earn no money themselves, such as a church, a granary or a lighthouse. They need few people.
3. Food makers, until homes and deals have enough, and in winter one maker of timber for the stoves.
4. Everything else, the best paid for each worker first.

- **A part of the crew** makes that part of the money and of the goods, rounded, at least one unit. A nursery or farm sows that much more rarely.
- **Nobody there:** no money, no goods, and it wears down no plants. It is of no use to others either: a carpenter gets no wood from an empty sawmill, a weaver no wool from an empty farm.
- **Love** does not depend on hands: people go to church in their free time.
- **Rivals** share their hands evenly over all their workplaces, and their goods do not depend on them.
- **Kingdoms from before edition 5** get the love they lose with their goods as a boost for ten days.

### What can be seen of it

Nothing below changes a number: the rules decide, and the villagers show it.

- **Residents** (`js/rules/residents.js`): every bed has a person with a name, a home and a job, the same after every reload and never saved. Workers come from the closest homes. Every third bed of a house is a child's while it has no work.
- **Errands** (`js/rules/errands.js`): goods are carried where they are used: to the next workshop, to homes, to the market, and to the quay while a ship trades.
- **Idle places** stand still, and goods lie ready beside those that make some: one piece, a few, or a stack.
- **Free time**: people visit the church, the library, the inn, the museum and the bathhouse, and in the evening many who are close go to church or to the inn.
- **Signs** (`Game.signs`, `js/ui/map/pops.js`): what is wrong with a building or plant. It stays until it is solved or waved away when something withers tonight, nobody works there, or the place does nothing at all. Everything else comes and goes. A sign that was waved away comes back only when the trouble was over in between. This is kept on the device.
- **Tapping people** shows who they are, on a road or where nothing can be built. Free ground always opens the build menu, whoever stands there, and beside an open menu a tap only closes it.
- **Bubbles** (`js/rules/feelings.js`): what people need and enjoy, always true. Cold homes, too little food and the worst noise stay like the important signs. In a rescue nobody names a need before it is over, and on a visit there are only joys. A tap shows the person. The page about the people lists the same, and the menu switches all of it: all, only problems, none.

In the code: `crews`, `crewOf(f)`, `filled(f)` and `deserted(f)` in `js/rules/kingdom.js`, `hasCrews` tells the player's kingdom from the others. `crews` is null while nobody is missing. In a save a marked figure has `first: true`. `node --no-warnings sim/crews.mjs` checks all of it, also that the build map promises what building really brings.

## Goods and comforts

Every working building makes one unit of its goods a day for each of its levels. A farm makes one unit of truffles for every pig that digs. A merchant brings 8 units a day for as long as his goods last.

Homes take goods, whatever deals leave of them. When everyone has some of a group, people cost 3% less love; when only half of them do, 1.5% less, and so on. For this any good of the group will do. Only the player's people give thanks this way, the rivals' do not. The town of a rival that joined goes on looking after itself: its people ask you for nothing, and what it makes is yours.

| Group | From rank | Goods | One unit a day is enough for |
|---|---|---|---|
| Food | City | Flour, fish, cheese | 5 people |
| Comfort | Kingdom of Love | Timber, cloth, furniture | 9 people |
| Luxury | Isles of Love | Honey, wine, pearls, truffles | 5 people |

**Bars.** Each group has a bar for the player's kingdom, on the main screen and on the page of the goods (`js/rules/needs.js`, `js/ui/board/needs.js`).

- **Every good has its part.** A bar has one segment for every good the player can make: its maker is unlocked and, for wine and pearls, its island is settled. Three goods of a group are a third each, and more of one never stands in for another. Food out of the ice cellar fills any gap.
- **New goods wait 5 days.** A good that begins to be needed, by a new rank or a new island, is only announced at first: its segment is dashed and shows the days that are left. Then it counts. Whoever makes enough by then notices nothing.
- **Seen before they matter.** A bar appears one rank before it counts: food from Town, comfort from City, luxury from Kingdom of Love.

| Group | What a bar that is not full does |
|---|---|
| Food | Work is slower the next day, by up to a quarter with nothing to eat, for money and for goods. Makers of food never slow down. Love goes no higher than 100% less 40% times what is missing, so 60% with no food at all. Nothing lifts love above that, and what is above sinks by at most 3% a night |
| Comfort | Houses need 50% for level 5, 75% for level 6 and 100% for level 7 |
| Luxury | 75% for levels 7 and 8 of churches and libraries and level 4 of inns, plazas and guildhalls; 100% to begin a [mega structure](#mega-structures) |

- Only the next step waits. What stands keeps its level, a mega structure that was begun goes on, and nobody loses a kingdom over hunger alone.
- **A feast day** follows when all bars that count were full for 5 nights in a row: 5% love at once and 10% more money for a day. It comes by itself, costs nothing, at most once in 10 days and never during a festival.
- **Kingdoms from before edition 6** get 10 days before anything counts.
- The Town of the Day and the rescues have no bars, nor have the rivals.
- In a save: `needs` (from which day on each good counts), `fed` (0 to 1, how well people ate last night) and `feast` (nights in a row, day of the last one). `node --no-warnings sim/needs.mjs` checks all of it.

Goods are spare when the kingdom makes them itself and neither a deal nor its homes need them. What was bought is not sold on.

**From abroad.** Only Rosmere has spices and only Ironholt has iron; far out in the [open sea](#the-open-sea) forges make it too. Markets, ships and goals do not count them as kinds of goods. Every unit of spices a day makes a new festival 10% stronger, every unit of iron makes upgrades 2% cheaper; more than 5 units add nothing. When the town of a rival is yours, it gives one unit for every 20 people there, at least 3.

**The Great Wedding** begins with the Isles of Love and takes 10 nights, and the party grows with each night that counts.

| | Rule | Night 1 | Night 10 |
|---|---|---|---|
| Guests | 5% of the people × the number of the night | 5% | 50% |
| Feast | $20 × people × the number of the night, but at most a quarter of a day's income × the number of the night | $20 a person, or a quarter of a day | $200 a person, or two and a half days |

- **People** are everybody in the kingdom, also in the town of a rival that joined: they celebrate too. Such a town still asks for no goods itself, but its share of the guests does. A day's income is counted without what festivals and teachers add.
- **Guests** need food, comfort and luxury and cost as much love as one of the kingdom's own people does on average.
- **A night counts** when the bars of the kingdom's own people are full, there is enough of all three groups for the people and the guests (guests take any good of a group), there are 3 units of spices and 3 of iron a day, the money for the feast is there, and love, with the guests, is not falling. This is decided in the evening, when the day ends; then the feast is paid.
- **Any other night waits.** Nobody comes: no feast is paid, no guest eats or costs love, and the nights that counted stay. The next evening has the same number of the night.
- Rivals offer what the guests of the coming night would miss, and do not ask for goods that are short for them.
- The last rank needs the wedding; whoever had that rank before keeps it. In the save there are only the nights that counted, `weddingDays`.

## Influence

Select a figure, or plan one, to see what it reaches. The same code works out the income and draws the picture.

| How | Who |
|---|---|
| Tiles around it | Most figures; many reach further with their level: sawmill and mill 2 tiles from level 5, nursery, farm and apiary 2 and then 3, pond 1 to 3, lighthouse 4 to 7, watchtower 2 to 5 |
| Along roads | Granary: everything connected. Market: houses up to 4, 6, 9, 12 steps away |
| Along canals | A pond's water goes 3 tiles far per level of the pond, to everything beside the canal. Water from the sea has no limit |
| The whole land | Church, library, inn and the landmarks |

- **Green and noise.** A house beside a tree, conifer or pond gains 0.3% love a day per house level. Beside a sawmill, mill or quarry it loses the same. Both cancel out.
- **Water.** Plants that water reaches do not age. A mill needs water; every level of it above the first adds a quarter.
- **From the sea.** Canals that hang together with one on a tile at the shore are full of sea water, however long they are. It is worth as much as the water of a level 1 pond: plants do not age, wheat grows to level 2, mills run.
- **Sprinklers** need no tile of their own. One can stand on every tile, on whatever is there or on bare ground, and stays when that is built over, moved, destroyed or withers. A sprinkler waters 2 tiles in every direction like a level 1 pond, as long as there is water up to 5 tiles away in every direction: the sea, a well, a pond, a canal with water, or another sprinkler that works. In winter it does not spray, but the ground stays damp and nothing changes. Rivals build none.
- **Wood.** Better wood pays more: conifer 1.25, cherry 1.5 and walnut 2 times as much as a tree. All four are trees in every other way. For sawmills a nursery counts as a tree of twice its level. It never wears down.
- **Sharing.** Sawmills share trees and nurseries, mills share wheat, carpenters share sawmills, weavers share the sheep of a farm and so do shepherd huts (a weaver and a hut do not take from each other), markets share customers. Fisheries, pearleries and apiaries near their own kind share the income, and so do vineyards and quarries side by side, and all markets or inns on one land.
- **Trees** grow to level 3 anywhere. Higher takes a sawmill of that level around them, a nursery of half that level, or a great oak of level 3.

## Goods on the road

A path carries nothing. Over a paved road or a cart road a building gets what stands too far away, just as if it stood in its reach.

- **How far.** Goods start on a road tile beside a source and end on one beside the building. It is enough that the road touches the edge: all sources that hang together with that one, corners too, count as well, even if some of them are in reach of the building already. They travel 4 paved tiles or 8 tiles of cart road. On a mixed way a paved tile counts as two.
- **Who gets what.** Sawmill: trees and nurseries. Mill: wheat. Farm: wheat, pastures, clover in summer, walnuts for its pigs. Carpenter: sawmills. Weaver and shepherd hut: farms. Bees fly, they use no roads.
- **How many.** A building gets up to 3 deliveries. A stable beside the same good roads adds 2, 3, 4, 5 by its level; the best one counts. What is in reach anyway uses up none.
- **Which.** The best come by themselves: what is worth most to the building, divided by one more than the number of buildings of its kind that have it in their own reach, then the nearest. Farms share nothing, so for them only the worth counts.
- **Building one.** A better road goes on a free tile or over a worse road; then only the difference is paid, and it brings no second one-off love. Destroying gives back half of everything paid for the tile. In all else it is a road.

## Animals, flowers and workshops

- **Flock.** A farm has 2, 3, 3, 4 sheep and 1, 1, 2, 2 pigs. Every pasture it uses adds a sheep, up to 4 more. A pasture feeds the animals like wheat of level 3 and never wears down.
- **Truffles.** Every pig digs under one walnut that its farm has in reach or gets by road: $8 a day, and $1 more per level of the walnut. The pigs choose the best walnuts. Pigs of different farms can dig under the same walnut, and each earns the full price. They are goods only while a pig digs.
- **Flowers** have no levels, never age and never wither. They rest and bloom again. In bloom a clover counts as 5 plants for bees (summer), wildflowers as 2 (spring to autumn), heather as 6 (autumn), and a cherry as 2 (spring). A resting flower counts as none. In summer clover also feeds farm animals like wheat of level 3, and all year wheat beside it does not age.
- **Furniture.** A carpenter earns for each of its working sawmills, 4 at most, times the kinds of wood they cut together. A road to a market, however long, brings the full price; without one it is half.

## Seasons

Ten days each; day 1 is spring. On the map Long winters, winter has twenty. In a kingdom with [weather](#weather) the first year is like that, and every later year is as long as the first but its seasons are not: each is up to 3 days longer or shorter than the map says, and together they make the same number of days. The page that opens a year, and the seasons page, tell all four lengths, and the seasons page also tells next year's.

| Season | |
|---|---|
| Spring | Nurseries and farms grow two plants at a time |
| Summer | Inns earn half more. Clover blooms |
| Autumn | Mills, farms and vineyards earn half more. Heather blooms |
| Winter | Nothing grows by itself. Weavers earn half more. Without timber, made or bought, people cost a fifth more love. Heated homes have bright windows and smoke |

The calendar is that of home. A land can have a season of its own: on a [snowy island](#the-snowy-island) it is always winter, on [hot springs](#hot-springs) the winter at home is one more spring, and the [Season Clock](#the-season-clock) holds one season on one island for a year. `game.season` is the calendar, `game.seasonAt(land)` the season of a land, `game.seasonOf(figure)` that of the place where something stands. All of them, and the picture, ask one function for lands that differ: `game.ownSeason(land)` gives the id of a season, or null where the calendar holds. What starts or stops a season of a place needs to change nothing else, as long as a `sync()` follows.

## Weather

Every kingdom that begins now has weather. It is decided before the first day by one number, the climate seed, so that the same kingdom always has the same weather, and what the player does changes nothing of it. It takes nothing from the dice of the game. The save holds it as `climate`; a save without it has no weather and keeps its seasons of ten days, as before.

- **Spells.** Weather comes in spells of 1 to 5 days, one to three in every season. A spell is mild, usual or harsh (×0.6, ×1, ×1.5 of what it does), and the older the kingdom the more harsh and the fewer mild ones come. Which weather comes depends on the season. Every other day is fair.
- **The first year** is the same everywhere: rain in spring, a dry spell in summer, wind and rain in autumn, a cold snap and wind in winter, all mild. Every weather of the early ranks comes once.
- **Rank.** A weather only comes once the kingdom is of the rank that knows it, and is a fair day before that. Peaceful kingdoms only know rain and wind, and those gently.
- **Forecast.** Everybody sees today and two days ahead. The weather station sees further, tells how bad a spell is, and its almanac tells the year. The forecast is never wrong. The chip under the season on the board, and the page behind it, tell what is on and what is coming. The people's advice (What next?) counts what helps against a coming weather a third more.
- **Which night.** What a weather does to plants happens in the night that ends the day it is on. What it does to earnings and love is in the figures of that day.

| Weather | From | Season | What it does |
|---|---|---|---|
| Rain | Hamlet | Spring, autumn | Every plant counts as watered. Mills ×1.12, apiaries ×0.5, fisheries ×0.9 |
| Dry spell | Hamlet | Summer | Plants that no water reaches lose 0.25 life more a night |
| Wind | Village | Spring, autumn, winter | Mills ×1.2, apiaries ×0.7, fisheries ×0.85 |
| Drought | Town | Summer | Dry plants lose 0.5 more. Everything earns ×0.93; mills ×0.7, farms ×0.8, apiaries ×0.75, vineyards ×1.15. Flour and cheese are made in smaller numbers |
| Heavy rain | Town | Spring, autumn | Plants beside a canal or pond lose 0.5 a night, other plants are watered. Everything ×0.94; sawmills ×0.65, quarries ×0.55, carpenters ×0.75, mills ×1.1 |
| Cold snap | Town | Winter | Homes a full granary of level 8 does not warm cost 8% more love. Everything ×0.95; weavers ×1.2, sawmills ×1.1, fisheries ×0.65 |
| Heat wave | City | Summer | Dry plants lose 0.4 more. Homes with no green within 2 tiles cost 6% more love. Everything ×0.94; inns ×1.3, vineyards ×1.2, mills ×0.85 |
| Storm | City | Spring, autumn, winter | Plants of level 3 or less without a wall or watchtower within 2 tiles lose 0.8. Houses below level 7 cost $2 each in repairs, never more than a fifth of a day's income. Everything ×0.88; fisheries ×0.35, pearleries ×0.4, mills ×0.45. A far voyage that is at sea meets it |

- **Harm and help.** The factors are those of usual severity; a mild or harsh spell scales what is more or less than 1, and the difficulty does as well. What is harm is made smaller by the weather station: ×0.85 from level 1, ×0.5 from level 3, ×0.2 with the storm drill. Help is never made smaller.
- **Small buildings are spared.** Goods are made in fewer units only by buildings of level 2 or more, and never less than one unit. The monument earns as always.
- **The Great Wedding** is kept from the weather: from the Isles of Love until the wedding is over, no weather makes fewer goods, so that no night is lost to it.
- **Rivals** have no weather, but their seasons are those of the player's kingdom.
- **Islands.** Every island has its own climate: the kind of land decides some of it (rich soil is dry-proof, rock is windy and stormy, a reef is stormy but cool, a volcano is hot and dry) and the seed of the kingdom gives each island one weather that hits it harder (×1.5) and one that is milder (×0.5). Home has none. The forecast page lists them. A weather is felt on every island as it is there; the forecast is the same for all.

In the code: `js/rules/weather.js` holds the years (`Climate`: `lengths`, `at`, `spells`, `on`, `forecast`, `landFactor`) and the table `EFFECTS`; `game.weather`, `game.weatherOn(day)`, `game.outlook(days)`, `game.seasonsOf(year)`, `game.shield`, `game.lookahead`; the look in `js/world/sky/weather.js` (rain, gusts, dust, ice, lightning, light and fog) and `js/world/models/sky.js` (the station); `game.setWeather` of the world draws it. To add a weather: an entry in `WEATHER` and `EFFECTS`, a look in `LOOKS` (sky.js) and an icon `w-<id>` in `js/ui/dom.js`.

### Simulation

`sim/` plays the real rules without a screen, to see what a change does to the pace of a game: `node --no-warnings sim/run.mjs [games] [difficulty] [days]` for the day each rank is reached (with `NO_WEATHER=1` for the game as it was, and `IGNORE_FORECAST=1` for a player who never reads the forecast) and `node --no-warnings sim/drag.mjs` for what weather costs a finished town, with and without a station. `node --no-warnings sim/fading.mjs` checks how fast love fades. `sim/baseline.txt` is the game before weather. `sim/saves.mjs` writes kingdoms that stand on a day of each weather, for a look in the browser.

## What everything earns

| Figure | A day, by level |
|---|---|
| House | $2.5, 4, 6, 8, 8.5, 10, 10.5 for each of its 2, 3, 4, 5, 7, 8, 10 people |
| Sawmill | $3, 3.2, 3.5, 3.7, 4, 4.2, 4.5, 4.8 per level of the trees, times what their wood is worth |
| Mill | $4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5 per level of the wheat, times the water |
| Farm | $1, 1.5, 2, 2.5 per level of the wheat its sheep and pigs eat, and truffles |
| Apiary | $1.5, 2, 2.4, 3 per plant |
| Carpenter | $7, 10, 13.5, 17 per working sawmill, times the kinds of wood |
| Weaver | $5, 8, 11.5, 15 per sheep |
| Shepherd hut | $3.5, 5.5, 8, 10.5 per sheep, a tenth more for every clover up to 2 tiles away, up to half more |
| Stable | 0.5, 1, 1.5, 2% love |
| Fishery | $14, 28, 46, 68 |
| Market | $2, 3.5, 5, 7 times the kinds of goods squared (from the 8th kind on each adds 8 instead), and $0.5, 0.8, 1.2, 1.6 per person in the houses it reaches |
| Inn | $0.3, 0.5, 0.75, 1 per 1% love, half as much again per settled island, up to three |
| Vineyard, quarry, pearlery | $30, 60, 95, 140 / $50, 100, 165, 240 / $45, 90, 145, 210 |
| Glassworks | $60, 120, 200, 300, shared by all at one sawmill |
| Bathhouse | 0.6, 1.2, 1.8, 2.5% love for every home up to 2 tiles away, half more with the hot spring that close, shared by all at one home |
| Tea garden | $40, 80, 130, 190, shared with others beside it, and 1, 1.5, 2, 3% love |
| Treehouse | $10 per inhabitant, and 6, 10, 14, 18% love |
| Instrument maker | $15, 30, 50, 75 for each of up to 3 ancient trees up to 2 tiles away, shared by all at one tree |
| Hot spring, ancient tree | 1% love |
| Forge | $50, 100, 165, 240, shared with others up to 2 tiles away, and 1, 2, 3, 4 iron |
| Dig site | 0.5, 1, 1.5, 2% love, and a find with a chance of 6, 9, 12, 16% a night |
| Museum | 0.4, 0.6, 0.8, 1% love for every different find, shared by all museums |
| Old wall | 0.3% love |
| Tree | 0.1, 0.3, 0.6, 0.9, 1.3, 1.7, 2.1, 2.6% love |
| Conifer | 0.2, 0.5, 0.8, 1.2, 1.6, 2, 2.5, 3% love |
| Cherry | 0.1, 0.3, 0.6, 0.9, 1.3, 1.7, 2.1, 2.6% love |
| Walnut | 0.05, 0.15, 0.3, 0.45, 0.65, 0.85, 1.05, 1.3% love |
| Clover, wildflowers, heather | 0.1%, 0.2%, 0.15% love |
| Pond | 0.5 to 4% love, minus 0.5% per road around it below level 4 |
| Road | 0.3% love per building on its network |
| Granary | 1, 1.4, 1.8, 2.2, 2.6, 3, 3.5, 4% love per mill or farm on its roads, and a quarter of that per wheat field up to 2 tiles away |
| Church | 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5, 3% love per building, divided by the distance |
| Library | 0.1, 0.13, 0.16, 0.19, 0.22, 0.25, 0.28, 0.32% love per person |

## Prices and perks

The first price is for the first copy, the others are upgrades. A bold number is the level that unlocks the perk.

| Figure | Prices | Perks |
|---|---|---|
| House | $35, $70, $110, $165, $220, $275, $325 | **4** Its garden counts as green for the houses beside it. **7** Thick walls: noise no longer bothers it. |
| Sawmill | $75, $45, $85, $200, $250, $200, $280, $350 | **8** Quiet saws: houses no longer mind it. |
| Tree | $10, $45, $65, $65, $85, $90, $95, $110 | **4** Deep roots: it never ages. **8** A giant: it counts as green for houses up to 2 tiles away. |
| Well | $50, $115, $205, $255 | **3** Its water reaches 2 tiles. **4** Plants it reaches win back one life a day. |
| Mill | $150, $190, $260, $280, $360, $360, $410, $660 | **8** Its bakery adds 5% love a day. |
| Wheat | $25, $40, $50, $65, $75, $85, $100, $110 |  |
| Pond | $225, $150, $160, $260, $180, $190, $200, $350 | **4** Swans: roads beside it no longer cost love. **8** Plants its water reaches win back one life a day. |
| Canal | $20 |  |
| Sprinkler | $120 |  |
| Road | $15 |  |
| Paved road | $45, over a road $30 |  |
| Cart road | $120, over a road $105, over a paved road $75 |  |
| Stable | $300, $220, $260, $500 |  |
| Cherry | $40, $65, $90, $90, $110, $120, $130, $150 | **4** Deep roots. **8** A giant. |
| Walnut | $80, $85, $110, $115, $140, $150, $165, $185 | **4** Deep roots. **8** A giant. It has 14 lives at every level. |
| Clover, wildflowers, heather | $20, $25, $30 |  |
| Pasture | $45 |  |
| Carpenter | $400, $200, $280, $650 |  |
| Weaver | $300, $170, $210, $600 |  |
| Shepherd hut | $220, $120, $170, $480 |  |
| Granary | $350, $360, $380, $450, $410, $450, $460, $500 | **8** Full stores: homes on its road stay warm in winter. |
| Conifer | $30, $65, $65, $85, $90, $95, $110, $120 | **4** Deep roots: it never ages. **5** Evergreen: it gives a fifth more love in winter. **8** A giant: it counts as green for houses up to 2 tiles away. |
| Library | $1,200, $650, $650, $650, $650, $650, $650, $850 | **8** Good plans: every upgrade costs 5% less. |
| Church | $800, $600, $600, $800, $600, $600, $800, $1,700 | **8** Buildings far away count as if they were 4 tiles away. |
| Nursery | $120, $175, $345, $460 | **3** Plants conifers, and reaches 3 tiles. |
| Farm | $150, $160, $350, $450 | **3** Good manure: its wheat grows one level higher. |
| Apiary | $160, $130, $250, $350 | **3** Shares its flowers with one apiary less. |
| Fishery | $90, $150, $210, $270 | **3** Sails further out: one fishery nearby no longer takes its fish. |
| Weather station | $400, $300, $450, $800 | **2** Barometer: it sees eight days ahead. **3** Early warnings: the harm of weather is halved, and it sees the next season. |
| Harbour | $400, $805, $920, $1,035 | **3** Fast ships: trading voyages take a day less. |
| Lighthouse | $600, $175, $400, $460 | **3** Brighter: boats in its light earn 75% more instead of half. **4** A beacon: boats in its light earn twice as much. |
| Landing | $0, $175, $290, $1,035 | **4** The island feeds itself: it no longer keeps a ship busy. |
| Market | $500, $500, $700, $1,200 | **3** Something for everyone: every home it reaches adds 0.3% love a day. |
| Inn | $600, $400, $850, $650 | **3** Wedding parties: 3% love a day. |
| Vineyard | $350, $345, $400, $520 | **3** Shares the sun with one vineyard less. |
| Quarry | $500, $550, $700, $850 | **3** Careful blasting: houses no longer mind it. |
| Pearlery | $450, $520, $635, $745 | **3** Deeper dives: one pearlery nearby no longer takes its pearls. |
| Glassworks, forge, dig site, museum | $5,000, $10,000, $20,000, $40,000 |  |
| Bathhouse, tea garden, treehouse, instrument maker | $5,000, $10,000, $20,000, $40,000 |  |
| Plaza | $2,000, $300, $350, $700 | **3** Fireworks: festivals last 2 days longer. **4** Everyone helps: festivals cost a third less. |
| Great oak | $2,500, $1,380, $1,380, $2,530 | **3** Acorns: trees on its island can grow to level 8 without foresters. **4** Blossom on every sill: all houses on its island count as beside green. |
| Guildhall | $2,000, $920, $1,035, $1,725 | **3** Apprentices: workplaces on its island need one hand less. **4** Masters: upgrades on its island cost 10% less. |
| Barracks | $400, $345, $520, $690 | **3** Drill: soldiers at home defend for one and a half. |
| Watchtower | $250, $230, $345, $520 | **3** Signal fires: every building it guards counts double. |
| Bank | $900, $700, $1,000, $1,800 | See [the bank](#the-bank). |
| Wall | $25 |  |

### The choice at level 4

On Normal and Hard there is a choice. On Peaceful and Easy there is none: a building of level 4 simply works as its first way. A second way that was chosen there before this rule goes on working.

When one of these reaches level 4 you choose what it becomes, for good (undo works until the day ends). It keeps going up in levels after that. You can also decide later: until then it works as the first choice does, and so do the buildings of the rivals and of older saves.

| Building | First | Second |
|---|---|---|
| Sawmill | **Careful foresters.** It replants what it cuts and no longer wears trees down. | **Big saws.** It earns a quarter more, but goes on cutting into the weakest tree. |
| Mill | **Sowers.** It sows again what it reaps and no longer wears wheat down. | **Heavy millstones.** It earns a quarter more, but goes on wearing down the weakest wheat. |
| Granary | **Wide cellars.** Fisheries and apiaries on its roads count too. | **Rich pantry.** Mills, farms and wheat bring two fifths more love. |
| Library | **Books by boat.** People on your other lands read too. | **Printing press.** It sells newspapers: $1 a day for everyone on its island. |
| Church | **Great bells.** They drown the noise: houses up to 3 tiles away no longer mind it. | **Pilgrims.** They come for the love: $0.50 a day for every 1% of it. |
| Weather station | **Almanac.** It sees the whole year ahead and the climate of every island. | **Storm drill.** Only a fifth of the harm of weather is left, and ships ride out usual storms. |
| Nursery | **Glasshouse.** It works in winter too. | **Orchard.** It sells fruit: $0.50 a day per level of every tree it reaches. |
| Farm | **Warm barn.** It works in winter too. | **Wool and ham.** Its animals earn a third more. |
| Apiary | **Candle makers.** Candles for every home: 2% love a day. | **Clover honey.** Every plant earns half as much again. |
| Fishery | **Friday feasts.** Fish for everyone: 2% love a day. | **Wide nets.** It earns two fifths more. |
| Harbour | **Trading house.** Every cargo of your ships sells for a quarter more. | **Love boats.** Honeymoon cruises cost a third less and bring 15% love instead of 10%. |
| Market | **Own stalls.** They count as one more kind of goods. | **Evening market.** Homes it reaches pay half as much again and add 0.5% love a day instead of 0.3%. |
| Inn | **Famous kitchen.** One other inn on its island no longer takes its guests. | **Honeymoon suites.** 3% more love a day. |
| Vineyard | **Wedding wine.** Twice the love. | **Old cellar.** Its wine sells for a quarter more. |
| Quarry | **Deeper pit.** One quarry beside it no longer takes its rock. | **Sculptors.** Statues for every square: 3% love a day. |
| Pearlery | **Wedding rings.** Pearls for every couple: 3% love a day. | **Big pearls.** It earns a quarter more. |
| Carpenter | **Cradles.** A cradle for every home: 3% love a day. | **Fine furniture.** It earns a quarter more. |
| Weaver | **Wedding dresses.** White cloth for every bride: 3% love a day. | **Winter coats.** It earns a quarter more. |
| Shepherd hut | **Highland songs.** They sing in the evening: 2% love a day. | **Smoked cheese.** It earns a quarter more. |
| Stable | **Riding school.** Every child learns to ride: 3% more love a day. | **Long reins.** Goods travel half as far again on its roads: 6 paved tiles or 12 of cart road. |
| Barracks | **Field kitchen.** All your soldiers cost half the upkeep. | **More bunks.** Room for 12 more soldiers. |
| Watchtower | **Night watch.** Everyone sleeps soundly: 2% love a day. | **Bastion.** Thick walls: 8 more defence. |
| Bank | **Fair lender.** Loans cost only half the interest. | **Big vault.** It lends 16 days of income, over 50 nights. |

Landmarks (plaza, great oak, guildhall) stand once per land and work for all of it. The great oak keeps plants from ageing and gives trees 50, 75, 100, 150% more love. The guildhall adds 10, 15, 20, 30% to workplaces. The plaza gives 2, 3, 4, 6% love a day and holds **festivals**: three days of income (two at level 4) buy 4 days (6 from level 3) of 10, 15, 20, 25% more income and 0.08, 0.1, 0.12, 0.16% love a day per person. Then people rest for 5 days.

## Chores

Every 5 people without a job or uniform do one chore a night, in the order you choose.

| Chore | What it does |
|---|---|
| Water plants | A dry plant does not age and wins back 1 life |
| Tend weak plants | A plant with 3 lives or less wins back 2 |
| Bring in the harvest | A mill, farm, apiary or vineyard earns a quarter more |
| Carry goods | A sawmill, fishery, quarry, pearlery, carpenter, weaver or shepherd hut earns a quarter more |
| Fix up homes | A house adds 0.2% love per level, all houses together at most 3% a night |

## Visitors and wishes

- About once a week someone comes by and waits 4 days: a merchant, a royal couple, a family without a home, a bard, a gardener, shipwrecked sailors, a teacher, a matchmaker, an architect or a gambler (on iPhones a juggler, who tosses the coin for nothing). Every choice says what it costs and does. Sums grow with your income. Not answering costs nothing.
- From day 3 the people wish for something. You have 7 days. Granting it pays; ignoring it costs 4% love. While the matchmaker shows a new player around, they wish for nothing.
- Fifteen goals, in any order, each with a reward. Truffle hunters is given in the morning after the first truffles.
- A merchant never offers furniture, cloth, cheese or truffles before you could make them.

### The first days with the matchmaker

A new player is asked once per browser whether the matchmaker should show them how to play. She gives six small tasks: a house, a tree beside it, a look at the house, the end of the day, a second house, and a sawmill beside trees. A task that is done already is skipped, and nothing is ever built for the player. The first days end when the hamlet becomes a village, or as soon as the player says they know the game; the first wish then comes two nights later at the earliest. After that she has a few words at each rank up to Kingdom of Love, and a hint the first time something new comes up. "How to play" in the menu holds all of it, together with the most important rules, and turns her hints on and off.

Some of its pages show small example towns, each built in several ways with what it earns: a sawmill in the street or in the wood, a field with a sprinkler or a canal, a paved road with and without a gap, and from Town on whole quarters for grain, wool and the market. They stand in `js/rules/examples.js` as maps of letters. What they earn is worked out by the rules, on a summer day with everybody at work, and the pictures are drawn when somebody looks at them.

In the save, `guide` is `{ step, told }`: the present task (0: not answered yet, 8: the first days are over) and the hints already given. Without it nobody is shown around; that is so in every older save.

## Islands and ships

On the page of the ships every island, settled or not, leads to a page of its own (`js/ui/pages/island.js`): the season there now and why, what is special, what can only be built there, its weather, people and land. The same page opens from the name of the island on the map of all islands, and from the sign at the top that names the island in view; a tap on the land of the map goes there. On both, towns of rivals, Stormwatch before it is won and the old kingdom lead to their own pages (`ui.showIsland` in `js/ui/pages/sea.js`).

The classic map:

| Island | Size | What is special |
|---|---|---|
| Greenholm | 7×7 | Rich soil: plants never age. Only place for vineyards |
| Stonehook | 6×6 | Rock: only place for quarries |
| Coral Cay | 5×5 | Coral: only place for pearleries |

Settling takes 2 days and costs $400, then $2,000, then $6,000 (other maps have [their own prices](#maps)). Harbours, fisheries, lighthouses and pearleries need a tile at the edge of the land, where a boat finds three by three tiles of water that touch the water beside the tile. The steps of a coast like a stair count, a gap one or two tiles wide does not. A harbour has one ship per level. Where their jetties run is only for the eye (`planJetties` in `js/world/sea/jetties.js`): all are planned together, so that they keep clear of each other, of boats, ships and land. Where there is no room for all, one ends at another as its branch. Every settled island keeps one busy until its landing has level 4.

| Voyage | Days | Needs | Brings |
|---|---|---|---|
| Along the coast | 3 | 1 kind of goods | $45, plus $27 per kind |
| Across the ocean | 8 | 3 kinds of goods | $240, plus $120 per kind. A storm may hit: half the money and 4% love lost. With [weather](#weather) it hits when a storm blows over the sea on a day of the voyage that is harder than a lighthouse (mild) and a storm drill (usual) ride out. In a kingdom without weather it is a 30% risk, 10% with a lighthouse |
| Visit old friends | 3 | an [old kingdom](#an-old-kingdom-across-the-sea), 1 kind of goods | 15% more than along the coast, and 1% love. One ship at a time |
| Honeymoon cruise | 4 | $60, plus $6 per person | 10% love |
| Long journey | 10, or 8 real hours, whichever comes first | | As much as both trading voyages together would bring when it leaves. One time in five a keepsake instead; the first is always the star globe. No storms |

Kinds of goods above 7 count half on every trading voyage.

Every trading ship already at sea lowers the price for the next one: with one out it gets 5/6, with two 5/7.

Only one ship at a time is on the long journey, and it does not lower the price for others. Its real hours also pass while the game is closed. Only time between two looks at the clock counts: a clock that is set back costs that stretch and nothing more, one that is set ahead brings the ship home.

### Maps

A new kingdom begins on one of these. Every map has at least one island each of rich soil, rock and coral, and both rivals. Other islands are plain meadows.

| Map | Home | Islands | Kingdom of Love | Isles of Love | Last crown | Settling |
|---|---|---|---|---|---|---|
| Classic | 15×15 | 7, 6, 5 wide | 80 people | 140, 3 islands | 280, 3 islands, 2 rivals | $400, $2,000, $6,000 |
| Small isle | 11×11 | 5, 4, 4 | 50 | 80, 3 islands | Pearl Crown: 130, 3 islands, 1 rival | as classic |
| Scattered islands | 9×9 | eight, 3 to 5 wide | 65 | 100, 4 islands | 205, 5 islands, 2 rivals | $150 to $2,500 |
| Great land | 19×19 | 4, 4, 3 | 85 | 145, 3 islands | 295, 3 islands, 2 rivals | as classic |
| Long winters | classic, with a winter of twenty days | | | | | |
| Random | 9×9 to 17×17 | 3 to 8, 3 to 10 wide | 65 to 85 | 95 to 150 | 190 to 295 | $400 to $6,000 |

- **Goals** go by the tiles of home and islands; what is more than on the classic map counts a third. With more than three islands, Isles of Love asks for 60% of them and the crown for 75%; "Island hopper" always asks for all.
- **Scattered islands** unlocks harbours at Village already.
- **Random** maps have a code of four letters. The same code gives everybody the same land. All land together is at most 15% more than on the classic map.
- **In a save** the map is `start: { id, seed? }`; without it, it is the classic one. The land is made from that alone, so what `js/rules/land/lands.js` makes of a seed must never change. `old: true` in it adds the land of an [old kingdom](#an-old-kingdom-across-the-sea); it changes nothing else on the map.

### The open sea

It begins on the morning after the Great Wedding, and at once for kingdoms whose wedding is over. Nobody hears of it before. One line in the news tells it; after that the page of the ships has three islands for sale.

- **What is for sale**: an ordinary island, a special one, and one more of either. The first three have a volcano among them. A bought offer makes room for a new one, until the kingdom has all it can buy. Offers do not go away, so there is no hurry.
- **Ordinary islands** are green meadows of 20 to 80 tiles in any of the six outlines. **Volcanoes** have 40 to 80 tiles, always with room for a building of 4×4 beside the crater. **Ruins** have 25 to 60, with room for one of 1×4 or 4×1. Beside that at least 12 more tiles are free on both. If there is a large building for a kind, the offer says whether it fits.
- **Price**: $50,000 for the first special island of 49 tiles, half of that for an ordinary one, more or less by tiles. Each of the first 12 bought makes all others dearer: a special one by 50%, an ordinary one by 35%. From the 13th on it is 10% for either. Where the last crown asks for fewer than 280 people, prices are lower by as much. All rounded to $500.
- **Buying** is paid at once, and only on the button that names the price. The island comes with the next night, with a landing of level 1. It cannot be undone. Like every island it keeps a ship busy until its landing has level 4. A kingdom can buy 30.
- **Prices of buildings** count for every such island on its own: ten houses at home do not make the first one there dearer, nor the other way round. Home and all islands of the map count together, as ever. Build menu and quick buttons show the price of the island in view. Opened from a tile, the menu greys out what cannot stand on that island and says why on the card. A building that is moved to where the next one costs more pays the difference.
- **The crater** covers 2×2 tiles in the middle of a volcano. Nothing can be built on it, and houses beside it lose love as they do beside a quarry.
- **Old walls**, 5 to 8 on an island with ruins, raise love by 0.3% a day each. They can be dug out for nothing; nobody can build new ones. A dig site finds a quarter more for each of up to four walls beside it.
- **Glass** is a kind of goods where it is made: it counts for markets and voyages. Merchants and rivals do not know it, so it is not for sale. Iron from forges makes upgrades cheaper like iron from Ironholt, and is not for sale either.
- **Tea and instruments** are goods in the same way: they count where they are made and are not for sale.
- **Finds**: twelve different ones, each at most once. When all are found, dig sites still raise love.
- **Snowy islands** have 25 to 60 tiles, always with room for a building of 3×3. See [below](#the-snowy-island).
- **Hot springs** have 23 to 35 tiles, always with room for a building of 3×3 and 12 more free tiles beside the spring. Smaller ones cannot hold that. See [below](#hot-springs).
- **Old forests** have 35 to 80 tiles, with the same room and 5 to 8 ancient trees. See [below](#the-old-forest).
- **War**: these islands lie too far out for the rivals, who neither raid nor take them on any difficulty. Home and the islands of the map are attacked as ever. Only the Storm Queen may strike back, and only on [Stormwatch](#stormwatch).

In the code: what is for sale is in `js/rules/land/offers.js`, the finds are in `js/rules/land/finds.js`, the pages in `js/ui/pages/islands.js`, the models in `js/world/models/opensea.js`. `game.openSea()` tells whether it has begun, `game.seaOffers` what is for sale, and `game.buyIsland(name)` buys. In a save it is `sea: { offers, coming, told }` and `finds: [id]`; without either there are no such fields. Offers are drawn from the seed of the kingdom, but take nothing from the dice of the game. A large building with `land: 'volcano'`, `land: 'ruins'`, `land: 'snowy'`, `land: 'springs'` or `land: 'forest'` in `TYPES` shows up in the offers by itself.

### Land out of the sea

Once the open sea has begun, the player can have ground made beside any land of their own, tile by tile: on the page of the ships, "New land", then "Make land". Or with a tap on the water right beside the land, which offers that one tile with its price. There is no limit, so islands may grow together until the whole map is one.

- **Price**: $5,000 for the first tile of a kingdom, and $1,000 more for every one after it: 10 tiles come to $95,000, 100 to $5.45 million. Where the last crown asks for fewer than 280 people it is less by as much, as for islands. It is paid at once and there the next morning. Until the night comes it can be undone. Until then it lies just under water, as one piece, and at dawn the ground climbs out of the sea, from the old shore outwards.
- **What it is like**: up to 3 tiles from the ground an island always had, just like the island: its season (also one that the [Season Clock](#the-season-clock) holds), its weather, its soil, and the buildings that need the island, large ones too. So plants never age beside Greenholm, and nothing grows beside a snowy island. This goes for every island, meadows and the towns of rivals too. Further out it is ordinary ground with the seasons and the weather of home.
- **The border**: a dashed line on the water shows these 3 tiles around every island of the player, from the day land can be made. Home has none, as nothing would differ. What counts is the island a tile counts to. While land is planned the line stands out, and tiles inside are green. Corners count, so the border of a 5×5 island is 11×11.
- **In the picture** the grass and the season of the island reach as far as the border. From the 4th tile on they fade to those of home.
- **Plants beside the snow** that were planted when it was ordinary ground there stay until they wither. Nobody can plant new ones.
- **What it counts to**: the island it was added to, the one with the most sides if there are several. So prices of buildings, one large building an island and everything else that goes by island stay as they are when islands grow together. What works on neighbours works across the border.
- **Islands that have grown together** with home need no ferry any more, and their ship is free. Being joined by land is enough, there need not be a road. Towers and walls protect all land that hangs together, and people walk across.
- **Where it cannot be**: 3 tiles of water stay before land that is not the player's, and 4 before an island that comes tomorrow. Stormwatch can be extended once all of it is won, the island of a rival once it is conquered.
- **The way to the sea** stays open: no harbour, fishery or other building at the shore may lose it, nor may a landing, unless its island is joined with home. A boat needs water three tiles wide all the way. The game says what is in the way.
- **What it brings**: 40 tiles built up like the rest of a full town earn about $35 to $60 a day each. So the first tile is paid back after some four months and the hundredth only after years, while a tile of the first meadow island costs about $500. It is there to spend money on, not to earn it.

In the code: `js/rules/land/filling.js` says what can be made and what it costs, `js/rules/land/lands.js` holds the ground in use (`isMade`, `isPlain`: beyond the border, `massOf`, `inBorder`), `soilAt(x, y)` in `js/rules/kingdom.js` tells what decides season, weather and soil, unlike `landAt(x, y)`, which tells what a tile counts to. `game.planGround(tiles)` and `game.makeGround(tiles)` plan and order it. The words are in `js/ui/pages/land-words.js`, how it lies under water and climbs out in `js/world/land/land-works.js`, the border in `js/world/sea/borders.js`. In a save it is `ground: { island: [x, y, x, y] }` and, until the night, `works: [{ x, y, land, paid }]`; without either there are no such fields. `node --no-warnings sim/ground.mjs` checks all of it.

### The snowy island

It is winter there all year, whatever the season at home.

- **Nothing grows.** Trees, flowers, wheat, vineyards, pastures, nurseries, farms and the great oak cannot stand there. The offer says so before it is paid, and so does the game when somebody tries.
- **Homes** need timber all year, made or bought anywhere in the kingdom, or a full granary of level 8 on their road, as at home in winter. In a cold home people cost a fifth more love. A warm one is cosy: 0.3% love a day per level of the house, on top of what gardens beside it give.
- **Ice cellar** ($5,000, $10,000, $20,000, $40,000): room for 40, 90, 180 or 350 units of flour, fish and cheese. Every night it takes in what homes and deals leave. When homes are short of food it gives them what they miss, guests of the Great Wedding too. All cellars count together. Taking one down or moving out loses what the others have no room for.
- **Sledge run** (the same prices): 0.5%, 1%, 1.5% or 2% love a day for every home on its island, the landing too. Several runs on one island share the homes.
- **Ice palace**: see [mega structures](#mega-structures).

In the code: `freezes(type, land)` in `js/rules/kingdom.js` tells what cannot stand there, `game.isCosy(house)` whether it is cosy, `game.larder` and `game.larderRoom` what is in the cellars. In a save it is `cellar`, a whole number, never more than the cellars have room for; without any food in them there is no such field. The models are in `js/world/models/snowy.js`. In the scene `paintPlaces` in `js/world/sky/seasons.js` paints lands with a season of their own on a small map that all materials read (`yearAt` in `js/world/figures.js`). It is painted when such a land or created ground comes or goes, so a new season at home makes no more work than before.

### Hot springs

It is warm there all year. Spring, summer and autumn come as at home; while home has winter, it is spring once more.

- **Plants** go on growing in winter, and homes need no timber to stay warm. What earns more in winter elsewhere, such as a weaver, does not do so here.
- **The hot spring** covers one tile. Nothing can be built on it. It raises love by 1% a day and counts as green for the houses beside it.
- **Bathhouse**: love for the homes around it, more of it close to the spring. Bathhouses share the homes.
- **Tea garden**: makes tea, 1 to 4 a day by level.
- **Botanical garden**: see [mega structures](#mega-structures).

### The old forest

- **Ancient trees**, 5 to 8 on an island, stand there from the start. Nobody can fell, move or plant them, and they never age. Each raises love by 1% a day and counts as green for houses up to 2 tiles away.
- **Treehouse**: a home for 3, 5, 7 or 9 people that stands on an ancient tree and nowhere else. No noise gets up there. The tree still counts as one for everything around it, and is there again when the treehouse is taken down.
- **Instrument maker**: makes instruments, 1 to 4 a day by level. Every instrument a day makes a new festival 5% stronger, 5 of them at most.
- **Great treehouse**: see [mega structures](#mega-structures).

In the code: `STAND` in `js/rules/land/offers.js` puts the spring and the trees on an offer, a type with `on: 'AncientTree'` can only be placed on such a figure, and `fixed: true` keeps a figure from being removed. The models are in `js/world/models/springs.js` and `js/world/models/forest.js`.

### Stormwatch

The island of the Storm Queen, 147 tiles, always with the same coast. It lies at the northern edge from the first day of the open sea, cannot be bought or settled, and takes none of the 30 places. Nor does it make other islands dearer. Ships find the way once three islands of the open sea are settled. It is won in three steps, each of which brings a part of the land to build on: the shore, the middle with old fields and ruins, and the rest. The castle stays, and nothing can be built in its place.

| Step | Her strength | What it takes |
|---|---|---|
| The harbour fort | 50 | One battle |
| The wall | 90 | At least one siege tower, one battle |
| The castle | 140 | A siege of ten days with a unit of food a day for every ten soldiers, then one battle |

- **Setting out**: ships take three days there and three back, one for every 25 soldiers and at least two. A siege tower takes 20 stone, 10 iron and 20 timber, counts as ten soldiers and fills as much room. There can be five, those with the army included. The page shows both strengths and the chance to win before anybody leaves, and the player can call them home until all is decided. Setting out costs 3% love.
- **Losing** costs soldiers, the towers and love, never land at home. Three days in a row without food end the siege.
- **Setting aside**: with the switch on, up to 8 units a day of each kind that is needed go into a store, out of what homes, deals and building sites leave. Only timber for towers comes before the homes, at most 3 units a day, as large towns burn all they have.
- **She strikes back** on normal and hard, first after 14 to 22 days, then after 24 to 32, until the castle falls. It is told five days before. About 24 soldiers come for the fort and 40 for the wall; soldiers at home, watchtowers and walls there help, and no more soldiers fall in the defence than came. If she wins, what stood on that part rests, and comes back when it is won again. Keepsakes can be placed anew at once. A part she took back is held with 30% less strength. Once the castle is won the island can never be lost.
- **In peace**: on Peaceful gifts win her instead, and nobody strikes back. A feast (80 food, 40 honey, wine or pearls, one day of income), a great gift (60 stone, 60 cloth or furniture, 30 spices, one and a half days of income), and a treaty (as much as the feast, then ten days of talks with 10 food and 4 honey, wine or pearls each; love has to be 70% or more).
- **An ally**: every 30 to 45 days she asks for a favour: a day of income, or 8 units of food or treats that are left over. She waits eight days. Helping brings 6% love and 20 days without storms at sea; a no does no harm.

In the code: the rules are in `js/rules/storm.js`, the outline in `js/rules/land/storm-map.js`, the page in `js/ui/pages/stormwatch.js`, the models in `js/world/models/storm.js`. `game.storm` is null before the open sea. It rolls dice of its own, so the rest of the kingdom goes on as without it. In a save it is `storm`, and the island stands among `islands` with the kind `storm`. `game.openIslands` counts the others.

### The Season Clock

Her treasure. Once a year, in spring, the player chooses an island and a season, and it stays so there until the year is over, in the rules and in the picture. It does not work at home, nor where one season never ends, and it brings no winter to hot springs. New land inside the [border](#land-out-of-the-sea) has the season too. Everything goes by the season of the place: what blooms, grows, withers and sprays, and whether homes need timber. Only the money that a season adds counts less, 40% of it: half more becomes a fifth more. So the best choice earns about as much as a year with all four seasons.

In the code: `js/rules/clock.js` and `game.setClock(land, season)`; `game.ownSeason(land)` tells the season. In a save it is `clock: { year, land, season }`.

### Islands with an outline of their own

A kingdom can own islands beyond its map.

- **Shapes** are in `js/rules/land/shapes.js`: `makeShape(outline, tiles, seed)` makes one of six outlines (`OUTLINES`: round, long, crescent, ring, halves, jagged), turned and mirrored by the seed, with exactly so many tiles (20 to 80 are meant, 140 works), the same in every browser. It is a short text: one number to the base of 36 for each row, bit by bit the tiles in it, joined by dots. `readShape(text)` gives `{ w, h, tiles }`, or null for anything that is not 4 to 200 tiles hanging together along their sides within 30×30.
- **To add one**: `designIsland({ kind, outline, tiles, seed, name? })` from `js/rules/land/lands.js` gives `{ kind, name, shape }`, which can be kept as an offer. `game.addIsland(that)` finds the place, settles it with a landing of level 1 and returns its land, or null when there is no room or no name left. It costs nothing and tells nobody; that is up to the caller. A volcano needs `stands` too, for its crater, and so do ruins, for their walls: `fillOffers` in `js/rules/land/offers.js` makes such islands. After that the usual `changed()` in `js/page/changes.js` shows it. It cannot be undone, and it ends what undo could take back before.
- **Place**: the free one closest to home, at least 14 tiles away from it, with room for ships on every side. The coast that faces open water has the landing. Give `x` and `y` for a place of its own. There are names for more than forty; any other name of letters can be given.
- **In a save** they are `islands: [{ kind, name, x, y, shape, landing: [x, y], stands? }]`, the landing and what stood there from the start counted from `x, y`. The outline itself is kept, so an island stays as it was whatever becomes of `js/rules/land/shapes.js`. Without any there is no such field. At most 50; one that overlaps other land, has a wrong name or no shore at its landing makes the save unreadable.
- **In the code** such a land is in `LANDS` and `ISLANDS` after those of the map, with `shape`, `w` and `h` and without `size`. Not all of its box is land: ask `TILES.get(land)` or `landAt(x, y)`. Water a boat cannot reach, as in a ring, is no shore. Its landing keeps a ship busy until level 4, like any other.
- **In the scene** `world.syncLands()` adds or removes them without loading anew.

### Buildings on several tiles

A type in `TYPES` with `size: [w, h]` stands on that many tiles, up to 5×5. The [mega structures](#mega-structures) do.

- The figure has `x, y`, the corner with the lowest numbers, and `turned: true` when it lies the other way round. `spanOf`, `tilesOf`, `middleOf`, `edgeOf` and `canTurn` in `js/rules/kingdom.js` tell the rest, and `figureAt` finds it on each of its tiles.
- `obstacle`, `canPlace`, `refusal`, `put` and `place` take `turned` last; `placeMany`, `planMany` and `spots` have it in every tile. All of it has to fit on one land, on free ground without a sprinkler; what a nursery or farm grew makes way. It cannot be moved or trade places.
- Reach, neighbours and roads count from its closest tile, and it counts once however many of its tiles are near.
- `placeNear(type, tile, turned, strict)` finds where it goes when the player taps a tile, null when that island has no room. `strict` keeps it from being turned, for the Turn button. `node --no-warnings sim/places.mjs` checks it.
- `inTheWay({ type, x, y, turned })` gives the tiles that keep it from standing there, all of them when the land itself will not do. The plan shows those in red.
- With `stages: n` in its type it is built in that many stages, see [mega structures](#mega-structures).
- Its model stands with its middle at 0, 0 and gets `(level, seed, stage)`. While one is planned the Turn button or the key R turns it.

### Mega structures

Very large buildings for the islands of the open sea. They bring an ability and beauty, no income. The rules are in `js/rules/mega.js`, what the player sees in `js/ui/pages/mega.js`, the models in `js/world/models/mega.js`, of the Storm Palace in `js/world/models/palace.js`. They stay hidden until the open sea has begun and the kingdom has an island where they may stand.

| Structure | Tiles | Island | Price | Goods a day | Wants within 2 tiles | Ability at full strength |
|---|---|---|---|---|---|---|
| Gallery | 1×4 | Ruins | $150,000 | 10 stone, 5 glass | a museum, 3 patches of flowers | 5% love a day for every different keepsake and find |
| Cathedral | 3×4 | Any of the open sea except Stormwatch | $300,000 | 20 stone, 10 glass | a plaza, 3 houses | Noise takes 80% less love from homes on every island, and every level of every house brings 0.15% love a day |
| Colosseum | 4×4 | Volcano | $400,000 | 20 stone, 5 iron | an inn, 4 pieces of road | Games once a season: 8 days, 25% more income, love for every inhabitant |
| Ice palace | 3×3 | Snowy | $250,000 | 10 glass, 10 timber | a sledge run, 3 houses | A ball once a winter: 8 days with 0.24% love a day for every inhabitant, and no home is cold until spring |
| Great treehouse | 3×3 | Old forest | $200,000 | 40 timber, 5 cloth | 3 ancient trees, with a treehouse on them or without | Homes on its island are never crowded: people there cost as little love as in a small town |
| Botanical garden | 3×3 | Hot springs | $250,000 | 10 glass, 10 stone | a pond, 3 patches of flowers | 8% love a day for every different kind of plant in the kingdom |
| Storm Palace | 5×5 | Stormwatch | $1,000,000 | 20 stone, 10 glass, 5 pearls | a plaza, 4 patches of flowers, rose beds or cherry trees | The Storm Queen lives there and comes to every feast: festivals last 2 days longer, games and winter balls bring 25% more love |

- **Four stages:** foundations, walls, roof, decoration. Each costs a quarter of the price, paid when the player begins it and never by itself, and then takes goods on five days. Until it is finished it has no ability.
- **Goods** come from what is left in the evening after deals and homes. A site takes all it needs for a day or nothing. When something is short, building waits and nothing is lost. Of several sites the one begun first comes first. Rivals offer what a site lacks.
- **Strength:** without everything it wants nearby it works at half strength.
- **One on an island,** of whatever kind. A second of the same kind may stand elsewhere, but only the strongest works. Great treehouses are different: each works for its own island.
- It **cannot be moved**. Taking it down gives back half of the money paid and no goods.
- **The games** cost two days of income. They need no rest after a festival, but never run beside one, and do not count for royal wishes about festivals.
- **The winter ball** can begin on any day of winter at home, once each winter, and costs one day of income. The player begins it. It brings no money. It lasts as a festival does and never runs beside one. No home is cold until spring, on snowy islands too, even without timber and even if the palace is taken down. At half strength it brings half the love and keeps away half of the cold.
- **The Storm Palace** can be built once all of Stormwatch is won for good, and nobody hears of it before. Only the land beside the castle of the Storm Queen has room for it. There is only one Stormwatch, so no other mega structure can be built there, also before it is won; the refusal does not say what the place is kept for. A Cathedral from an older save stays, and has to be taken down to make room.
- **The Storm Queen as a guest:** the last 2 days of a festival (1 at half strength) are hers. They bring the love of the festival and no extra money. The price stays the same, and so does the day of the next festival, as if she had not come: she makes festivals longer, but neither richer nor more frequent. Games and the winter ball keep their 8 days, which fill most of a season, and bring 25% more love (12.5% at half strength). What counts is how strong the palace is when the feast begins. She can be seen at the feast, else at her palace.
- **Kinds of plants** are trees, conifers, cherries, walnuts, wheat, clover, wildflowers, heather, vineyards, great oaks, tea gardens and ancient trees, twelve in all.
- **In a save** a site carries `stage` (0 to 3) and `days` (0 to 5; at 5 it waits for the player to begin the next stage), and `paused: true` after a night without goods. A finished one has none of them. `paid` is what was paid so far; a save with more than the stages can have cost is refused, so prices may go up later but not down. `gamesDay` is the day the last games began, and `festival.games` tells games from a festival. `ball: { day, power }` is the last winter ball, on a day of a winter, with a power of 1 or 0.5, and `festival.ball` tells it from a festival. `festival.queen` (1 or 0.5) says that the Storm Queen came and how strong her palace was; only a kingdom that has won Stormwatch can have it, and a festival has no `income` in the days that are hers.
- **To add another:** an entry in `MEGA` with size, island, price, goods, wants and text; its model with stages 0 to 3 and finished; its name and texts in `js/language/pl/` and its noun in `js/ui/dom.js`. An ability that is love or money a day is its `work`. Any other asks `mega.js` for the strength where it takes effect, as `House` does for the Cathedral.

### The Seven Wonders

The seven mega structures are the goal after the last crown. The rules are in `js/rules/wonders.js`, the page and the line on the board in `js/ui/pages/wonders.js`.

- **The page** is in "Your kingdom" from the first day of the open sea. It names all seven, also those that cannot be built yet, with what they do and their next step. A tap goes there. Only the Storm Palace stays a secret until all of Stormwatch is won.
- **The board** shows how many are built once the highest rank is reached, and the next step of the one the player follows. Nothing is followed by itself.
- **The last crown** ends with a page that names the wonders as what is left to do, with a button to them.
- **When the seventh is finished** in the night, a page celebrates it and offers the picture to share. The kingdom is called Kingdom of the Seven Wonders on the board, on its picture and for visitors, for as long as all seven stand, and the board tells about the royal wish of the year instead. The rank stays what it was.
- **What counts** is what stands finished today. One that is taken down no longer counts.
- **The Cathedral** is only sent to islands that no other wonder needs. Whoever begins it elsewhere is told before paying which wonder loses its place.
- In a save, `wonder` is the type the player follows. Everything else is worked out.

## Royal wishes and keepsakes

From the first win on, every year (from spring to winter) offers three royal wishes. You may choose one, or none; on the day you chose you can still change your mind. A wish that cannot be granted any more in what is left of the year cannot be chosen. Nothing is lost when a wish is not granted, and the next spring brings three others. The rules are in `js/rules/reign.js`.

| Wish | Granted when |
|---|---|
| Our own bread | the flour, fish and cheese you make, less what you sell, are enough for a quarter more people than live here, at least 25 more than now and at least 50 |
| Every single heart | the year ends with 100% love |
| Music and lanterns | 3 festivals began |
| Quiet shores | the rest of the year passes without a battle (not in a peaceful kingdom, nor when all rivals are friends) |
| Good neighbours | 3 deals with rivals were kept to the end |
| White sails | voyages came home: 5 for every ship that is not busy with an island, 6 to 25 |
| A green year | 20 nights in a row no plant withers and there are at least 80% as many plants as when you chose, 20 or more |
| A warm winter | on every winter night all homes are warm and love is 75% or more, for as many nights as the winter of that year has |
| Nobody goes without | on 10 nights every home has all its food and comfort |
| Made by hand | you make 2 more kinds of goods at a time than now, 5 to 8 |

A granted wish gives a keepsake: statue, maypole, fountain, rose bed, sundial, love arch, bandstand or dovecote, those you have least of first. The star globe only comes from long journeys. Keepsakes wait in the build menu for as long as you like, cost nothing to place or move, have one level and bring 1% love a day, the star globe 2%. They cannot be destroyed, only taken back, and then they wait again. So do those on an island that a rival takes.

In the save, `reign` is `{ year, offer: [{ id, gift }], wish, declined, won: [{ id, year }], keepsakes: { type: how many } }`, and the voyage `journey` has `left` (real milliseconds still to go) and `seen` (when the clock was last looked at). Older saves have neither.

## Taxes and the royal project

The night after the Great Wedding is complete a kingdom begins to count what it earns: production less upkeep, chores, voyages, deals (what they cost taken off), guests, loot, wishes, goals, gifts and what visitors pay. Money that is only given back, for what is destroyed or a settling that failed, does not count, and what is bought makes no difference. A kingdom that was married before there were taxes begins to count on its next night.

On the first morning of every year the bill comes for the days counted, the first time only for those since the wedding. The average day is taxed in parts, and the sum is multiplied by the number of days:

| Of the income of an average day | Tax |
|---|---|
| up to $10,000 | 0% |
| $10,000 to $30,000 | 5% |
| $30,000 to $60,000 | 15% |
| above $60,000 | 30% |

For a whole year of 40 days that is nothing at $10,000 a day, 1⅓ days of income at $30,000, 2½ at $40,000 and 7 at $100,000. The page of the kingdom shows the average day beside the bill: it is higher than the daily income in the bar, because ships, deals and gifts count too.

The bill is paid in full, whatever is there, and only it takes money below zero. Until the money is back nothing can be bought: no buildings, upgrades, festivals, gifts, ships that cost something or plants by the gardeners. Income, homes, love, deals and stages that are paid for go on, and what is free can still be placed. A [bank](#the-bank) that stands already still lends. There is no interest on this debt. The people make no new wish, and one that runs out costs no love. No soldier leaves because of a bill; only when a night makes the debt larger some go home, as they do at zero, and the debt stays as it was.

Once a year from the first bill on, a royal project can be paid for on the page of the royal wishes: 16 average days of the year before, rounded to $1,000. It brings one of ten keepsakes that come in no other way, each with 2% love a day: carousel, hot-air balloon, swan pool, music box, lantern tree, peacock, telescope, crystal heart, wind harp and ferris wheel, in this order, those you have least of first. Every further copy of one has other colours.

In the save, `tax` is `{ since, earned, last: null | { days, average, bill }, project }`: the day the counting began, money earned since then, the last bill, and the year of the last project (0 for none). Only a save with `tax` may have money below zero. A figure from a project has `look` when it is not the first copy: 1, 2 and so on.

## The bank

A kingdom can have one bank, from the rank of City on. It needs a road and 1, 2, 3 or 4 workers, earns nothing itself, and lends money:

| Level | Days of income | Paid back over |
|---|---|---|
| 1 | 3 | 15 nights |
| 2 | 5 | 20 nights |
| 3 | 8 | 30 nights |
| 4 | 12 | 40 nights |
| 4, Big vault | 16 | 50 nights |

- **Borrowing**: all of that, half or a quarter of it, rounded down. A festival does not make it more. The page of the bank names what goes back every night and in all before you agree. The money comes at once, also while money is below zero, and no taxes are due on it.
- **Interest** is 10% of the sum, 5% with a fair lender, and never grows.
- **Every night** the bank takes the same share, after everything that was earned and before a tax bill. If there is less, it takes what is there, and the loan runs longer; below zero it takes nothing. There is no penalty.
- **Paying back early** is possible any day. It saves the interest of the nights to come.
- One loan at a time. The bank cannot be torn down while one runs. If it is lost in a raid, the loan runs on as agreed.

Borrowing and paying back can be undone until something else happens. In the save, `loan` is `{ owed, night, rate }`: what is still to pay back, interest included, what goes back every night, and the interest.

## Trade with the rivals

Rivals make offers, and you accept them or leave them: so much of a good a day for so much money a day, for 10 days. A rival runs three deals with you at once. Only what a kingdom makes itself and can spare is for sale; rivals also sell what their merchants bring (4 of each a day), and at least half of everything they have. You cannot buy and sell the same good, not even with two different rivals. Rosmere alone has spices, Ironholt alone has iron: 1 a day, and 1 more for every 20 of their people.

- They offer you what your people and the next guests of the Great Wedding miss, as much as they miss, and 2 a day of any good you do not have yet. Of spices and iron it is 1 a day, or what the Great Wedding still needs. What your people miss most stands first.
- They buy what they need, as much as they need and can pay for. They pay at most $120, a quarter of their daily income and 1% of their purse a day, for all deals together.
- For the first unit of a good a rival gives its base price, 0.2% more for every dollar they earn a day. Each further unit up to what they need is worth a little less, down to half. Units count over all your deals, so slicing a deal gains nothing.
- For what you buy, the first two units cost 30% of the base price each. More units, and spices and iron, cost more the more you earn (0.1% for every dollar a day) and the more of their stock you take. A kind your markets do not have yet also costs 55% of what it brings them.
- The better they like you, the better the price: up to 20%, which allies always give.

Base prices: timber 15, flour, fish 20, honey 25, cheese 30, cloth 35, wine, furniture 40, stone 45, truffles, iron 50, pearls, spices 60.

A deal keeps its price until it ends, whatever happens to prices. If one side has too little of the goods, the whole deal shrinks to that share for the day, money too: nobody pays for what does not come. The journal says so once for each deal. A rival without money pays what it has. If you cannot pay, the deal ends, with 8 relation lost. War, joining and conquest end all deals; an alliance does not. A deal cannot be undone.

**Trading towns.** Once both rivals have joined or are conquered, two towns from far away want to do business: Farhaven (fish, cloth, honey, stone, pearls) and Goldwick (cheese, furniture, wine, timber, flour, truffles), 24 of each a day. They always sell every good they have left, also when your people miss none of it: then it is 8 a day, unless you sell that good yourself. Otherwise they make offers by the same rules, as towns of 200 people who earn $26 each a day and neither like nor dislike you, so an ally pays more. They only trade: no gifts, no war, no land on the map. In the save, `rivals.ports` is `true` once they have come.

A deal brings 2 relation when it starts and 4 when it ends, if any goods came at the end.

In the save a deal is `{ id, rival, out, in, money, since, until }`. Kingdoms from when you could propose deals yourself may still have swaps, and deals of 5 or 20 days: they run to their end, and `counters`, `rests` and `trust` in such saves are left out. Deals from before goods had amounts (`kind`, `good`) are read as 2 units bought or 1 unit sold and marked `old`: they run on unchanged until they end.

## Soldiers and difficulty

Barracks have room for 5, 10, 18, 30 soldiers. Training costs $40, keeping one $2 a day. The defence of a land is the soldiers at home (they defend every land), plus its watchtowers (4, 7, 11, 16, and 0.5 for every building they reach) and its walls (1 each, 2 at the shore).

| Difficulty | Income | Love people cost | Raids | Invasions | Home can fall | Choice at level 4 | Weather |
|---|---|---|---|---|---|---|---|
| Peaceful | ×1.1 | ×0.85 | no | no | no | no | only rain and wind, gently |
| Easy | ×1.1 | ×0.9 | yes | no | no | no | ×0.7 |
| Normal | ×1 | ×1 | yes | yes | no | yes | ×1 |
| Hard | ×0.9 | ×1.1 | yes | yes | yes, and that ends the game | yes | ×1.25 |

The rivals build none of the goods and roads above that came later: better roads, stables, cherries, walnuts, flowers, pastures, carpenters, weavers and shepherd huts. They may hold them on a land they took, and they buy these goods.

### Battles that can be seen

The night decides a battle as ever; in the morning it is acted out where it happened, before the news. Nothing below changes a number.

- **What is shown**: ships land, both sides form up on the beach, archers shoot from up to four watchtowers near by, and one side gives way. Raiders carry crates and sacks to their ships, and the buildings the rules picked lose their level in a cloud of dust. On land that is taken the flag changes its colour. Nobody dies: exactly as many as were lost sit down and are helped away.
- **How many**: up to 60 on a side, allies in their own colour among them. Above that one figure stands for several, and the words give the true number. Where there are too few soldiers, up to eight villagers help with brooms, hoes and pitchforks. They are for show and count for nothing.
- **Several in one night**: the one that matters most is shown (Home first, then land that changes hands). The others have a **Watch** button in the news until the game is loaded again.
- **To leave it**: *Skip*, Escape or Back at any moment, or double speed. The kingdom is saved before the scene begins, so a scene never comes twice and nothing depends on watching it.
- **Not shown** with *Battles: Only the news* in the menu (kept on the device), in the Town of the Day, on visits and on Stormwatch. With reduced motion there is a still picture above the news instead.

In the code: `Rivals.takeBattles()` hands out the facts of the night's battles, which are not part of a save. `js/world/battle/battle-scene.js` turns them into a script, where every place is a matter of the time alone; `js/world/battle/battles.js` runs it, `js/world/battle/fighters.js` draws it. `node --no-warnings sim/battles.mjs` checks the scenes on every land: numbers, losses, buildings, loot and flag have to agree with the facts, and nobody may walk through a house or into the sea.

## The Town of the Day

Whoever has won a Kingdom of Love once finds a small town on the title screen: the same for everybody on the same date, and a new one at midnight, by the clock of the player. It needs no server. Every other day it is an empty field, as told here, and on the days between a [rescue](#rescues).

- **Ten days**, beginning as a town (rank 2) with $600. There are no visitors, wishes, raids or royal wishes, so luck decides nothing: the same moves always bring the same result.
- **Every town has a twist**: something that cannot be built, more or less money, or a gift for all ten days. They stand in `TWISTS` in `js/rules/daily/daily.js`.
- **And one goal**: people at home, money earned a day, or money in the treasury, counted on the morning after day 10.
- **Hearts**: one for finishing, two and three for reaching the amounts of the town with at least 60% love. When love runs out there is no stamp, but the town can be played again as often as one likes; the best result counts.
- **Stamps**: every finished date gives one, and seven bring a keepsake of the kind the kingdom has least of. Stamps never expire and need not come in a row.
- **The player's kingdom** is not touched. The address `#town=2026-12-29` decides what the page shows, as for a visit; while it does, `js/saves/shelf.js` and `js/online/online.js` write nothing. Only the town of today opens, or one that was begun before midnight.

The list of towns, `js/rules/daily/towns.js`, is written by `node --no-warnings sim/towns.mjs`. It plays every candidate with somebody who does nothing, casual players, one that follows "What next?" to the letter, and planners who play for the goal. A town stays only when the best plan brings at least 35% more than play without a plan: the usual casual result, or doing nothing where that is better. Two hearts lie a fifth of the way from there to the best plan found, about where following "What next?" leads; three lie three fifths of the way, so they take a plan of one's own. `sim/towns.mjs check` plays the list again with other dice. After a change to prices or incomes, run it anew.

### Rescues

A rescue is a town that already stands, with a problem. The letter of the mayor tells what the people see, not why. The towns and letters stand in `RESCUES` in `js/rules/daily/rescue.js`: three plans for each problem, turned and mirrored.

| Letter | What is wrong | What has to get better |
|---|---|---|
| Nobody can sleep | Sawmills beside the houses | Love must not fade any more |
| The garden is dying | Dry plants, and a well where nothing grows | So many plants with lasting water; rain does not count |
| Everyone works, nobody earns | Too many sawmills share too few trees | What the sawmills earn a day |

- **Nothing else may suffer.** There must be at least as many people as at the beginning. In the first problem the town also has to earn nine tenths of what it did, in the others love may fall by little.
- **Solved** is it when everything holds on two mornings in a row; then the town ends at once. One heart for holding out ten days, two for solving it, three for solving it in the few days the town allows. The reason is told only at the end, to who solved it.
- **No money from tearing down.** Nothing was paid for what stands there, so destroying it gives nothing back.

`node --no-warnings sim/rescues.mjs` writes the list, `js/rules/daily/rescues.js`. It plays every plan in every season with somebody who does nothing, with casual players, with one that follows "What next?", and with four that look for an answer in one way only: moving, building, upgrading, or tearing down and building. The amounts come from what the second best way reaches. A rescue stays only when doing nothing does not solve it, following "What next?" does not bring three hearts, and at least two ways solve it. `sim/rescues.mjs check` plays the list again with other dice.

In the browser, `kingdom-of-love-town` holds `{ id, save }` and `kingdom-of-love-stamps` holds `{ open, stamps: { date: { hearts, value } }, claimed }`. They stay on the device and are not saved online.

## Years, rest and several kingdoms

A year is the four seasons together. On the first morning of a new one a page takes the place of the morning's note: people, money and love a year ago and now, and the best that happened. For this the save holds `since`, how the kingdom stood when the year began: `{ day, people, money, love, rank, done, islands, won }`. A save without it starts counting on the day it is loaded.

**Rest** (from that page) lets the town fall asleep; after eight seconds nothing is drawn until it is woken. No days pass. Whoever comes back after more than three hours gets a card that says where things stand. When the kingdom was played last is kept in the browser, not in the save.

**Saved kingdoms.** Starting a new kingdom, opening another one or taking one from a link puts the present one on the shelf, with its journal and a picture. Only the player removes a kingdom. A lost one is not kept. When the browser has no room left, nothing changes. The kingdom being played stays under the storage key `kingdom-of-love`, the others each have a key of their own (`kingdom-of-love-shelf-…`, see `js/saves/shelf.js`).

A kingdom that **cannot be read** also goes to the shelf. "Get a link" gives it out just as it is kept, so that somebody can find out why. The shelf looks at it again each time the game is loaded: once a newer version can read it, it can be opened like any other.

### Showing a kingdom

**Show your kingdom** in the menu offers a picture of the town (name, day, people, islands) and a link to look around. Both are made on the device, and nothing is sent before the player presses a button. A link cannot be taken back, and it holds the whole save, so whoever really wants to can play on from it.

- **Two kinds of links.** `#kingdom=` holds a save, and whoever opens it goes on playing it. `#visit=` holds `{ name, save }` and only shows it. Both are read by `js/saves/transfer.js`, and the save goes through the same checks as every other.
- **A visit** is the address: `js/saves/visit.js` looks at it once, while the page loads, and `visited` is set or null from then on. The visitor can move about, select buildings and read the numbers. No day ends, no order reaches the rules, and nothing about kingdoms is written to the browser. A reload stays there; "Back to my kingdom" or the Back button leads home.

### An old kingdom across the sea

After the first win a kingdom can be **retired**, on the page of the win or under "Your kingdom". It goes to the shelf whole, with the mark "Retired", and the next kingdom begins. Until Start is pressed there, nothing changes. Opening it again takes the mark off. When a new kingdom begins, one of the retired ones, or none, can be chosen as the old kingdom.

- **What it is:** the town as it looked then, on a land of its own (15×15). From a larger home the fullest 15×15 tiles are shown. Nobody lives there and nothing ages; it counts for no goal, price or rank, and rivals leave it alone. What happens later in the kingdom on the shelf does not change it.
- **At the start** it gives an heirloom, the keepsake it had most of or else a statue, and $60 plus $5 for every 25 people it had, up to $120.
- **Every spring** from the second year on, on day 4 of the year, its ship brings 1.5 days of income, at least $60, and 3% love.
- **Voyages** can go there, see [the table](#islands-and-ships).
- **In a save** it is `old: { name, year, people, love, gift, figures: [[type, x, y, level]] }` (a 1 at the end of a building on several tiles that is turned), a few thousand letters, together with `start.old`. One without the other cannot be read. The rules are in `js/rules/old.js`.

Saves have version 2, and edition 6 since food, comfort and luxury have bars (5 since every workplace has a crew of its own). A better road is saved as a Road of level 2 or 3. Older ones do not load.
