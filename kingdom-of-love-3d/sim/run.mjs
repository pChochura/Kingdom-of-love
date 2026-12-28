// Plays many kingdoms with the bot, in parallel, and prints on which day each rank was reached.
//   node --no-warnings sim/run.mjs [games=40] [difficulty=normal] [maxDays=400] [jobs=cpus-1]
//   NO_WEATHER=1 plays the same kingdoms without weather and with the old calendar, as before.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

if (!isMainThread) {
  const { play } = await import('./bot.mjs');
  parentPort.postMessage(workerData.seeds.map(seed => ({ seed, ...play({ seed, ...workerData.options }) })));
} else {
  const { RANKS } = await import('../js/game.js');
  const [games = 40, difficulty = 'normal', maxDays = 400, jobs = Math.max(1, availableParallelism() - 1)] = process.argv.slice(2).map((a, i) => i === 1 ? a : Number(a));
  const seeds = Array.from({ length: games }, (_, i) => (i + 1) * 7919);
  const chunks = Array.from({ length: Math.min(jobs, games) }, (_, j) => seeds.filter((_, i) => i % Math.min(jobs, games) === j));
  const runs = (await Promise.all(chunks.map(list => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seeds: list, options: { difficulty, maxDays, weather: !process.env.NO_WEATHER } } });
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
  if (process.env.SIM_JSON) console.log(JSON.stringify(runs));
}
