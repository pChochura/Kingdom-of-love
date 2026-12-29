-- Apart from the first file, because pg_cron comes with Supabase and not with every Postgres: the tests leave this one out.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('game-tidy', '7 * * * *', $$ SELECT game.tidy(); DELETE FROM cron.job_run_details WHERE end_time < now() - interval '7 days'; $$);
