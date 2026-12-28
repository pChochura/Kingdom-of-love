// A server to build the game's pages against, with an empty database that is gone when it stops, and with Google and Apple played by the tests.
// A second address gives the tokens that a real sign-in would: http://localhost:8798/?provider=google&player=anna&nonce=...
import { createServer } from 'node:http';
import { SECRETS, start, tokenOf } from './server.js';

const { url } = await start({ port: 8797 });
createServer(async (request, response) => {
  const ask = new URL(request.url, 'http://localhost').searchParams, provider = ask.get('provider') === 'apple' ? 'apple' : 'google';
  response.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
  response.end(await tokenOf(provider, { nonce: ask.get('nonce') ?? '', sub: ask.get('player') ?? 'anna' }));
}).listen(8798, '127.0.0.1');
console.log(`Server: ${url}\nTokens: http://localhost:8798/?provider=google&player=anna&nonce=...\nOwner:  Authorization: Admin ${SECRETS.ADMIN_SECRET}\nThe game has to run at http://localhost:8000. Ctrl+C ends it.`);
