// The way in. Everything that belongs to the provider (Supabase: an Edge Function, which runs in Deno, and Postgres) is in this file and in supabase/;
// the rest needs only what every JavaScript server has, and Postgres.
import postgres from 'npm:postgres@3.4.12'; // the same version as in package.json
import { databaseOn } from './database.js';
import { answer } from './routes.js';

const NAME = '/kingdom'; // of the function: Supabase puts it before the path
const env = Deno.env.toObject();
// Few connections, given back soon: many copies of this function can run at once, and the database takes only so many.
const db = databaseOn(postgres(env.SUPABASE_DB_URL, { max: 3, idle_timeout: 10, connect_timeout: 10, connection: { search_path: 'game' } }));

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith(`${NAME}/`)) url.pathname = url.pathname.slice(NAME.length);
    return answer(request, { env, db, url, address: request.headers.get('CF-Connecting-IP') ?? 'local' }); // set by the provider: nobody can send a false one
  },
};
