// Builds the iPhone app, uploads it to App Store Connect and waits until testers can have it. Run it through ../publish_testflight.sh.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { APP, BUNDLE, connect, findApp, HERE, KEY, LANGUAGES, openVersion, pause, readKey, readText, run, Trouble, VERSION, versions } from './connect.mjs';

const OUT = join(APP, 'ios/App/build'), IPA = join(OUT, 'export/App.ipa'), NOTES_MAX = 4000, PATIENCE = 45; // minutes

const HELP = `Usage: publish_testflight.sh [OPTIONS]

Options:
  -b, --build             Build and sign the app before publishing
  -c, --credentials FILE  key.json (default: APP_STORE_KEY or scripts/app-store/key.json)
  -i, --ipa FILE          Another .ipa file (default: the one --build makes)
  -n, --notes "TEXT"      What to test, in English only
                          (default: release_notes.txt of the listing, every language)
      --app-store         Also choose this build for the version in the App Store. Submitting it stays up to you
      --dry-run           Let Apple check the app without uploading it
  -h, --help              Show this help

Examples:
  ./scripts/publish_testflight.sh --build --dry-run
  ./scripts/publish_testflight.sh --build
  ./scripts/publish_testflight.sh --app-store         # the build that is already there`;

const command = (name, ...args) => { try { execFileSync(name, args, { cwd: APP, stdio: 'inherit' }); } catch { throw new Trouble(`${name} ${args.find(a => !a.startsWith('-')) ?? ''} failed, see above.`); } };

async function build(api, key) {
  const { data } = await api.get('/v1/bundleIds', { 'filter[identifier]': BUNDLE, limit: 200 }), team = data.find(b => b.attributes.identifier === BUNDLE)?.attributes.seedId;
  if (!team) throw new Trouble(`${BUNDLE} is not among the identifiers of the developer account.`);
  console.log('🔨 Building the app...');
  if (!existsSync(join(APP, 'node_modules'))) command('npm', 'ci');
  command('npm', 'run', 'sync');
  const project = join(APP, 'ios/App/App.xcodeproj');
  if (/CODE_SIGN_ENTITLEMENTS/.test(readFileSync(join(project, 'project.pbxproj'), 'utf8'))) throw new Trouble('The project has entitlements now (such as Sign in with Apple). The archive here is not signed and would lose them without a word: sign it in build() of release.mjs first.');
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  // Signed only when it is exported: signing the archive would take a registered iPhone.
  const archive = join(OUT, 'App.xcarchive'), plist = join(OUT, 'export.plist');
  command('xcodebuild', 'archive', '-quiet', '-project', project, '-scheme', 'App', '-configuration', 'Release', '-destination', 'generic/platform=iOS', '-archivePath', archive, 'CODE_SIGNING_ALLOWED=NO');
  writeFileSync(plist, JSON.stringify({ method: 'app-store-connect', destination: 'export', signingStyle: 'automatic', teamID: team, uploadSymbols: true, manageAppVersionAndBuildNumber: false }));
  execFileSync('plutil', ['-convert', 'xml1', plist]);
  console.log('🔏 Signing it...');
  command('xcodebuild', '-exportArchive', '-archivePath', archive, '-exportPath', join(OUT, 'export'), '-exportOptionsPlist', plist, '-allowProvisioningUpdates', '-authenticationKeyPath', key.path, '-authenticationKeyID', key.id, '-authenticationKeyIssuerID', key.issuer);
}

/** What is in the file, whatever package.json says by now. */
function look(ipa) {
  if (!existsSync(ipa)) throw new Trouble(`Not found: ${ipa}\nRun with --build to make it.`);
  let info;
  try { info = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', '-'], { input: execFileSync('unzip', ['-p', ipa, 'Payload/*.app/Info.plist'], { stdio: ['ignore', 'pipe', 'ignore'] }), encoding: 'utf8' })); } catch { throw new Trouble(`${ipa} is not an iPhone app.`); }
  if (info.CFBundleIdentifier !== BUNDLE) throw new Trouble(`${ipa} is ${info.CFBundleIdentifier}, not ${BUNDLE}.`);
  return { version: info.CFBundleShortVersionString, number: info.CFBundleVersion };
}

const findBuild = async (api, app, version, number) => (await api.get('/v1/builds', { 'filter[app]': app.id, 'filter[preReleaseVersion.version]': version, 'filter[preReleaseVersion.platform]': 'IOS', ...(number && { 'filter[version]': number }), sort: '-uploadedDate', limit: 1 })).data[0];

async function processed(api, app, { version, number }) {
  for (const end = Date.now() + PATIENCE * 60000; Date.now() < end; await pause(30)) {
    const found = await findBuild(api, app, version, number), state = found?.attributes.processingState;
    if (state === 'VALID') return found;
    if (state === 'FAILED' || state === 'INVALID') throw new Trouble(`Apple could not use the build (${state}). The reason is in the e-mail from Apple, and under TestFlight in App Store Connect.`);
  }
  throw new Trouble(`The build was not ready after ${PATIENCE} minutes. Apple writes an e-mail if something is wrong with it. Once it shows under TestFlight, run this again without --build to add the notes.`);
}

run(async () => {
  let values; try { ({ values } = parseArgs({ options: { build: { type: 'boolean', short: 'b' }, credentials: { type: 'string', short: 'c', default: KEY }, ipa: { type: 'string', short: 'i' }, notes: { type: 'string', short: 'n' }, 'app-store': { type: 'boolean' }, 'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } })); } catch (e) { throw new Trouble(`${e.message}\n\n${HELP}`); }
  if (values.help) return console.log(HELP);
  if (values.build && values.ipa) throw new Trouble('Use either --build or --ipa.');
  const notes = values.notes ? { 'en-US': values.notes } : Object.fromEntries(Object.entries(LANGUAGES).map(([locale, play]) => [locale, readText(join(HERE, '../play-store/listing', play, 'release_notes.txt'), NOTES_MAX)]));
  const key = readKey(values.credentials), api = connect(key), app = await findApp(api);

  if (values.build) {
    if (await findBuild(api, app, VERSION)) throw new Trouble(`App Store Connect already has version ${VERSION}. Raise the version in package.json, or leave out --build to go on with that one.`);
    await build(api, key);
  }
  const ipa = values.ipa ? resolve(values.ipa) : IPA, file = look(ipa), name = `${file.version} (${file.number})`;
  console.log(`📦 ${app.attributes.name} ${name}`);
  const altool = what => command('xcrun', 'altool', what, ipa, '--api-key', key.id, '--api-issuer', key.issuer, '--p8-file-path', key.path);
  if (values['dry-run']) { altool('--validate-app'); return console.log(`✓ ${name} passed the check. Nothing was uploaded.`); }

  if (await findBuild(api, app, file.version, file.number)) console.log('   It is already in App Store Connect, so it is not uploaded again.');
  else { console.log('⏳ Uploading...'); altool('--upload-package'); }
  console.log('⏳ Waiting for Apple to prepare it, usually 5 to 30 minutes...');
  const { id } = await processed(api, app, file);

  const { data: old } = await api.get(`/v1/builds/${id}/betaBuildLocalizations`, { limit: 50 }), type = 'betaBuildLocalizations';
  for (const [locale, whatsNew] of Object.entries(notes)) {
    const is = old.find(l => l.attributes.locale === locale);
    if (is) await api.patch(`/v1/${type}/${is.id}`, { type, id: is.id, attributes: { whatsNew } });
    else await api.post(`/v1/${type}`, { type, attributes: { locale, whatsNew }, relationships: { build: { data: { type: 'builds', id } } } });
  }
  console.log(`🎉 ${name} is on TestFlight.`);
  if (values['app-store']) {
    const { open } = await versions(api, app), version = await openVersion(api, app, open, file.version);
    await api.patch(`/v1/appStoreVersions/${version.id}/relationships/build`, { type: 'builds', id });
    console.log(`🎉 It is chosen for version ${file.version} in the App Store. Look it over in App Store Connect and press "Add for Review".`);
  }
});
