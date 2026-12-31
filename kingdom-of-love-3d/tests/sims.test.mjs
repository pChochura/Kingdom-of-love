// The checks of sim/ that say whether something is wrong. The others there only print how a game goes, for whoever balances it.
import { test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile), cwd = fileURLToPath(new URL('..', import.meta.url));
const save = name => `tests/saves/${name}.json`;
const CHECKS = [['battles'], ['fading'], ['ground'], ['pace'], ['places'], ['sounds'], ['needs', save('grown')], ['crews', save('young')], ['crews', save('hard')], ['crews', save('grown')]];
test('sim', { concurrency: 3 }, async t => { await Promise.all(CHECKS.map(([name, ...args]) => t.test([name, ...args].join(' '), { timeout: 110000 }, () => run(process.execPath, ['--no-warnings', `sim/${name}.mjs`, ...args], { cwd })))); });
