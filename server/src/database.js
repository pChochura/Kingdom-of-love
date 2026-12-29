// The database as the other files use it: SQL with ? for every value, or ?1, ?2 where one is used more than once.
const numbered = new Map(); // the same few queries come again and again
function forPostgres(sql) {
  let n = 0;
  return numbered.get(sql) ?? numbered.set(sql, sql.replace(/\?(\d*)/g, (_, which) => `$${which || ++n}`)).get(sql);
}
const TRIES = 8, AGAIN = new Set(['40001', '40P01']); // what Postgres says when two batches got in each other's way

/** sql: a client of postgres.js. Counts and times come as numbers: none here is ever near 2^53. */
export function databaseOn(sql) {
  sql.options.parsers[20] = Number; // bigint
  const ask = (on, text, values) => on.unsafe(forPostgres(text), values, { prepare: true });
  return {
    first: async (text, ...values) => (await ask(sql, text, values))[0] ?? null,
    all: async (text, ...values) => [...await ask(sql, text, values)],
    /** Several at once: as a whole or not at all, and as if nothing else happened meanwhile. Gives the rows of each part. */
    async batch(parts) {
      for (let tried = 1; ; tried++) {
        try {
          return await sql.begin('isolation level serializable', async t => {
            const out = [];
            for (const [text, ...values] of parts) out.push([...await ask(t, text, values)]);
            return out;
          });
        } catch (e) {
          if (!AGAIN.has(e?.code) || tried === TRIES) throw e;
          await new Promise(done => setTimeout(done, Math.random() * 20 * tried));
        }
      }
    },
  };
}
