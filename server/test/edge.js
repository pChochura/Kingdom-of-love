// Runs the built function in Deno, as Supabase does. Whatever it asks the world outside goes to the test at OUTSIDE instead.
const real = globalThis.fetch;
globalThis.fetch = (url, { method = 'GET', body } = {}) => real(Deno.env.get('OUTSIDE'), { method: 'POST', body: JSON.stringify({ url, method, body: body ? String(body) : '' }) });
const { default: server } = await import('../supabase/functions/kingdom/index.js');
Deno.serve({ hostname: '127.0.0.1', port: Number(Deno.env.get('PORT')), onListen: ({ port }) => console.log(`port ${port}`) }, server.fetch);
