// Plays many kingdoms with the bot, in parallel, and prints on which day each rank was reached.
//   node --no-warnings sim/run.mjs [games=40] [difficulty=normal] [maxDays=130] [jobs=cpus-1]
//   IGNORE_FORECAST=1 plays a player who never reads the forecast.
//   NO_WEATHER=1 plays the same kingdoms without weather and with the old calendar, as before.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

if (!isMainThread) {
  const { play } = await import('./bot.mjs');
  parentPort.postMessage(workerData.seeds.map(seed => ({ seed, ...play({ seed, ...workerData.options }) })));
} else {
  const { RANKS } = await import('../js/rules/game.js');
  const [games = 40, difficulty = 'normal', maxDays = 130, jobs = Math.max(1, availableParallelism() - 1)] = process.argv.slice(2).map((a, i) => i === 1 ? a : Number(a));
  const seeds = Array.from({ length: games }, (_, i) => (i + 1) * 7919);
  const chunks = Array.from({ length: Math.min(jobs, games) }, (_, j) => seeds.filter((_, i) => i % Math.min(jobs, games) === j));
  const runs = (await Promise.all(chunks.map(list => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seeds: list, options: { difficulty, maxDays, weather: !process.env.NO_WEATHER, heed: !process.env.IGNORE_FORECAST } } });
    w.once('message', done); w.once('error', fail);
  })))).flat().sort((a, b) => a.seed - b.seed);

  const quantile = (list, q) => list[Math.min(list.length - 1, Math.floor(q * list.length))];
  console.log(`${games} kingdoms, ${difficulty}, up to ${maxDays} days`);
  console.log('rank'.padEnd(18) + 'reached'.padStart(8) + 'median'.padStart(8) + 'p10'.padStart(6) + 'p90'.padStart(6));
  for (let r = 1; r < RANKS.length; r++) {
    const days = runs.filter(x => x.rankDay[r] !== undefined).map(x => x.rankDay[r]).sort((a, b) => a - b);
    console.log(RANKS[r].name.padEnd(18) + (days.length ? `${days.length}/${games}`.padStart(8) + String(quantile(days, 0.5)).padStart(8) + String(quantile(days, 0.1)).padStart(6) + String(quantile(days, 0.9)).padStart(6) : '0'.padStart(8)));
  }
  console.log(`ended early: ${runs.filter(x => x.over).length}`);
  const median = list => { list = list.filter(n => n !== undefined).sort((a, b) => a - b); return list.length ? list[Math.floor(list.length / 2)] : '-'; };
  console.log('day'.padEnd(6) + 'people'.padStart(8) + 'income'.padStart(8) + 'love'.padStart(6) + 'money'.padStart(9));
  for (const d of [60, 90, 120]) console.log(String(d).padEnd(6) + [['people', 8], ['income', 8], ['love', 6], ['money', 9]].map(([k, w]) => String(median(runs.map(r => r.snaps?.[d]?.[k]))).padStart(w)).join(''));
  if (process.env.SIM_JSON) console.log(JSON.stringify(runs));
}
