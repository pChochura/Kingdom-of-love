// The way in. Everything that belongs to the provider (Cloudflare Workers and its database D1) is in this file and in wrangler.jsonc;
// the rest needs only what every JavaScript server has, and SQLite.
import { answer } from './routes.js';
import { tidy } from './limits.js';

/** The database as the other files use it: SQL with ? for every value. A batch happens as a whole or not at all, and gives the rows of each part. */
const database = d1 => ({
  first: (sql, ...values) => d1.prepare(sql).bind(...values).first(),
  all: async (sql, ...values) => (await d1.prepare(sql).bind(...values).all()).results,
  batch: async parts => (await d1.batch(parts.map(([sql, ...values]) => d1.prepare(sql).bind(...values)))).map(r => r.results),
});

export default {
  fetch: (request, env) => answer(request, {
    env, db: database(env.DB),
    address: request.headers.get('CF-Connecting-IP') ?? 'local', // set by the provider: nobody can send a false one
    allowed: async (kind, key) => (await env[kind].limit({ key })).success,
  }),
  scheduled: (_, env) => tidy(database(env.DB)),
};
