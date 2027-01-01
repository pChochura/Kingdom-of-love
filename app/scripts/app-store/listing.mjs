// Sends the texts and pictures of the listing to the App Store. Only shows what would change unless --commit is given.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { connect, findApp, HERE, KEY, LANGUAGES, OPEN, openVersion, pause, readKey, readText, run, Trouble, VERSION, versions } from './connect.mjs';

const PRIVACY = 'https://pchochura.github.io/Kingdom-of-love/privacy/', SUPPORT = 'https://github.com/pChochura/Kingdom-of-love/issues';
const CATEGORY = { primaryCategory: 'GAMES', primarySubcategoryOne: 'GAMES_SIMULATION', primarySubcategoryTwo: 'GAMES_STRATEGY' };
/** The large iPhone. Apple still calls it 6.7 inches, and scales the pictures down for all the others. */
const SCREEN = 'APP_IPHONE_67', SIZES = ['1320x2868', '1290x2796', '1260x2736'], MOST = 10;
/** Pictures without words, the same in every language: the header of the page, and what stands in search results. */
const BANNERS = [
  { file: 'header.png', size: '3840x1646', placementType: 'PRODUCT_PAGE_HEADER_ASSET' },
  { file: 'search.jpg', size: '3840x2560', placementType: 'APP_STORE_SEARCH_RESULTS_ASSET' },
];
/** The app preview, the same in every language. It is too large for the repository, so it may be missing here: then the one that Apple has stays. still: what is seen until it plays. */
const PREVIEW = { file: join(HERE, 'listing/preview.mp4'), type: 'IPHONE_67', still: '00:00:25:00', most: 500e6 };

const HELP = `Usage: publish_appstore_listing.sh [OPTIONS]

Options:
  -c, --credentials FILE  key.json (default: APP_STORE_KEY or scripts/app-store/key.json)
      --commit            Change the listing, not only show what would change
      --skip-images       Only the texts
      --offline           Only check the files here, without asking Apple
  -h, --help              Show this help`;

/** A picture, checked against the sizes that Apple takes. */
function readPicture(file, sizes) {
  if (!existsSync(file)) throw new Trouble(`Not found: ${file}`);
  const said = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', '-g', 'hasAlpha', file], { encoding: 'utf8' }), of = name => said.match(new RegExp(`${name}: (\\S+)`))?.[1], size = `${of('pixelWidth')}x${of('pixelHeight')}`;
  if (!sizes.includes(size)) throw new Trouble(`${file} is ${size}. Apple takes ${sizes.join(', ')}.`);
  if (of('hasAlpha') === 'yes') throw new Trouble(`${file} has transparency, which Apple does not take.`);
  const bytes = readFileSync(file);
  return { file, bytes, sum: createHash('md5').update(bytes).digest('hex') };
}
function readPreview() {
  const { file, most } = PREVIEW; if (!existsSync(file)) return null;
  const bytes = readFileSync(file); if (bytes.length > most) throw new Trouble(`${file} is larger than the ${most / 1e6} MB that Apple takes.`);
  return { file, bytes, sum: createHash('md5').update(bytes).digest('hex') };
}
const readBanners = () => BANNERS.map(b => ({ ...readPicture(join(HERE, 'listing', b.file), [b.size]), ...b }));

function readListing() {
  return Object.entries(LANGUAGES).map(([locale, play]) => {
    const own = join(HERE, 'listing', locale), shared = join(HERE, '../play-store/listing', play), folder = join(own, 'screenshots');
    const files = existsSync(folder) ? readdirSync(folder).filter(f => /\.(jpe?g|png)$/.test(f)).sort().map(f => join(folder, f)) : [];
    if (!files.length || files.length > MOST) throw new Trouble(`${folder} has ${files.length} pictures. Apple takes 1 to ${MOST}.`);
    return { locale,
      info: { name: readText(join(shared, 'title.txt'), 30), subtitle: readText(join(own, 'subtitle.txt'), 30), privacyPolicyUrl: PRIVACY },
      version: { description: readText(join(shared, 'full.txt'), 4000), keywords: readText(join(own, 'keywords.txt'), 100), promotionalText: readText(join(shared, 'short.txt'), 170), supportUrl: SUPPORT, whatsNew: readText(join(shared, 'release_notes.txt'), 4000) },
      pictures: files.map(file => readPicture(file, SIZES)) };
  });
}

/** Brings the texts of one language up to date. Returns their id, or nothing when they would only be made by --commit. */
async function texts(api, commit, { type, parent, list, locale, wanted }) {
  const is = list.find(l => l.attributes.locale === locale), changed = Object.entries(wanted).filter(([k, v]) => is?.attributes[k] !== v).map(([k]) => k);
  if (!changed.length) return is.id;
  console.log(`   ${is ? 'change' : 'add'}: ${changed.join(', ')}`);
  if (!commit) return is?.id;
  if (is) { await api.patch(`/v1/${type}/${is.id}`, { type, id: is.id, attributes: Object.fromEntries(changed.map(k => [k, wanted[k]])) }); return is.id; }
  return (await api.post(`/v1/${type}`, { type, attributes: { locale, ...wanted }, relationships: { [parent.name]: { data: { type: parent.type, id: parent.id } } } })).data.id;
}

/** Sends a file in the parts that Apple asks for. */
async function send(operations, { file, bytes }) {
  for (const { method, url, offset, length, requestHeaders } of operations) {
    const answer = await fetch(url, { method, headers: Object.fromEntries(requestHeaders.map(h => [h.name, h.value])), body: bytes.subarray(offset, offset + length) });
    if (!answer.ok) throw new Trouble(`${basename(file)} could not be uploaded (${answer.status}). Run the script again.`);
  }
}
async function upload(api, set, { file, bytes, sum }) {
  const { data: { id, attributes } } = await api.post('/v1/appScreenshots', { type: 'appScreenshots', attributes: { fileName: basename(file), fileSize: bytes.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set } } } });
  await send(attributes.uploadOperations, { file, bytes });
  await api.patch(`/v1/appScreenshots/${id}`, { type: 'appScreenshots', id, attributes: { uploaded: true, sourceFileChecksum: sum } });
}
const stateOf = p => p.attributes.assetDeliveryState?.state;

async function pictures(api, commit, localization, wanted) {
  const sets = localization ? (await api.get(`/v1/appStoreVersionLocalizations/${localization}/appScreenshotSets`, { limit: 50 })).data : [];
  let set = sets.find(s => s.attributes.screenshotDisplayType === SCREEN)?.id;
  const shown = async () => (await api.get(`/v1/appScreenshotSets/${set}/appScreenshots`, { limit: 50 })).data, old = set ? await shown() : [];
  if (old.length === wanted.length && old.every((p, i) => p.attributes.sourceFileChecksum === wanted[i].sum && stateOf(p) !== 'FAILED' && stateOf(p) !== 'AWAITING_UPLOAD')) return;
  console.log(`   pictures: ${wanted.length} new${old.length ? ` in place of ${old.length}` : ''}`);
  if (!commit) return;
  set ??= (await api.post('/v1/appScreenshotSets', { type: 'appScreenshotSets', attributes: { screenshotDisplayType: SCREEN }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: localization } } } })).data.id;
  for (const p of old) await api.delete(`/v1/appScreenshots/${p.id}`); // old and new together may be more than Apple takes
  for (const p of wanted) await upload(api, set, p); // one after another: that is the order they are shown in
  for (let i = 0; i < 60; i++) {
    const now = await shown(), failed = now.find(p => stateOf(p) === 'FAILED');
    if (failed) throw new Trouble(`Apple refused ${failed.attributes.fileName}: ${failed.attributes.assetDeliveryState.errors?.map(e => e.description ?? e.code).join(', ')}`);
    if (now.length === wanted.length && now.every(p => stateOf(p) === 'COMPLETE')) return;
    await pause(5);
  }
  console.log('   ⚠️  Apple is still working on the pictures. Look at them in App Store Connect later.');
}

async function preview(api, commit, localization, wanted) {
  const sets = localization ? (await api.get(`/v1/appStoreVersionLocalizations/${localization}/appPreviewSets`, { limit: 50 })).data : [];
  let set = sets.find(s => s.attributes.previewType === PREVIEW.type)?.id;
  const shown = async () => (await api.get(`/v1/appPreviewSets/${set}/appPreviews`, { limit: 50 })).data, old = set ? await shown() : [];
  const states = p => [p.attributes.assetDeliveryState, p.attributes.videoDeliveryState].filter(Boolean), refused = p => states(p).find(s => s.state === 'FAILED');
  if (old.length === 1 && old[0].attributes.sourceFileChecksum === wanted.sum && !refused(old[0]) && !states(old[0]).some(s => s.state === 'AWAITING_UPLOAD')) {
    const { id, attributes } = old[0];
    if (attributes.previewFrameTimeCode === PREVIEW.still) return;
    if (attributes.videoDeliveryState?.state !== 'COMPLETE') return console.log('   preview: Apple is still working on it. Run this again later, to choose its still picture.');
    console.log('   preview: another still picture');
    if (commit) await api.patch(`/v1/appPreviews/${id}`, { type: 'appPreviews', id, attributes: { previewFrameTimeCode: PREVIEW.still } });
    return;
  }
  for (const p of old) if (refused(p)) console.log(`   ⚠️  Apple refused the video: ${refused(p).errors?.map(e => e.description ?? e.code).join(', ')}`);
  console.log(`   preview: new${old.length ? ` in place of ${old.length}` : ''}`);
  if (!commit) return;
  set ??= (await api.post('/v1/appPreviewSets', { type: 'appPreviewSets', attributes: { previewType: PREVIEW.type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: localization } } } })).data.id;
  for (const p of old) await api.delete(`/v1/appPreviews/${p.id}`);
  const type = 'appPreviews', { data: { id, attributes } } = await api.post(`/v1/${type}`, { type, attributes: { fileName: basename(wanted.file), fileSize: wanted.bytes.length, mimeType: 'video/mp4' }, relationships: { appPreviewSet: { data: { type: 'appPreviewSets', id: set } } } });
  await send(attributes.uploadOperations, wanted);
  await api.patch(`/v1/${type}/${id}`, { type, id, attributes: { uploaded: true, sourceFileChecksum: wanted.sum } });
  console.log('   Apple now works on the video, which can take a day. Run this again later: only then can its still picture be chosen.');
}

/** The banners lie once in the asset library of the app, and a placement puts them on the page of each language. Apple gives no checksum back, so it is kept in the name. */
async function banners(api, commit, app, wanted, pages) {
  const { data: library } = await api.get(`/v1/apps/${app.id}/assetLibrary`), type = 'appAssetLibraryImages';
  const { data: images } = await api.get(`/v1/appAssetLibraries/${library.id}/images`, { 'filter[category]': 'CREATIVE_ASSETS', limit: 200 });
  const places = (await Promise.all(images.map(async i => (await api.get(`/v1/${type}/${i.id}/placements`, { include: 'appStoreVersionLocalization', limit: 200 })).data.map(p => ({ id: p.id, image: i.id, placementType: p.attributes.placementType, page: p.relationships?.appStoreVersionLocalization?.data?.id }))))).flat();
  for (const banner of wanted) {
    const referenceName = `${banner.file} ${banner.sum.slice(0, 12)}`, { placementType } = banner;
    let image = images.find(i => i.attributes.referenceName === referenceName && !['AWAITING_UPLOAD', 'FAILED', 'REJECTED', 'ARCHIVED'].includes(i.attributes.state))?.id;
    const missing = pages.filter(page => !page || !places.some(p => p.image === image && p.placementType === placementType && p.page === page));
    if (image && !missing.length) continue;
    console.log(`🖼  ${banner.file}: ${image ? 'put it' : 'new, put'} on ${missing.length} pages`);
    if (!commit) continue;
    if (!image) {
      const { data } = await api.post(`/v1/${type}`, { type, attributes: { category: 'CREATIVE_ASSETS', fileName: banner.file, fileSize: banner.bytes.length, referenceName }, relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: library.id } } } });
      image = data.id; await send(data.attributes.uploadOperations, banner);
      await api.patch(`/v1/${type}/${image}`, { type, id: image, attributes: { uploaded: true } });
    }
    for (let i = 0; ; i++) {
      const { state, stateDetails } = (await api.get(`/v1/${type}/${image}`)).data.attributes;
      if (state === 'FAILED') throw new Trouble(`Apple refused ${banner.file}: ${JSON.stringify(stateDetails)}`);
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
      if (i === 60) throw new Trouble(`Apple is still working on ${banner.file}. Run the script again later.`);
      await pause(5);
    }
    for (const page of missing) {
      for (const old of places) if (old.page === page && old.placementType === placementType) await api.delete(`/v1/appAssetLibraryPlacements/${old.id}`); // there is room for one
      await api.post('/v1/appAssetLibraryPlacements', { type: 'appAssetLibraryPlacements', attributes: { placementType, placementGroup: 'DEFAULT_PROFILE' }, relationships: { image: { data: { type, id: image } }, appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: page } } } });
    }
  }
}

run(async () => {
  let values; try { ({ values } = parseArgs({ options: { credentials: { type: 'string', short: 'c', default: KEY }, commit: { type: 'boolean' }, 'skip-images': { type: 'boolean' }, offline: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } })); } catch (e) { throw new Trouble(`${e.message}\n\n${HELP}`); }
  if (values.help) return console.log(HELP);
  const listing = readListing(), wide = readBanners(), film = readPreview(), pages = [], { commit = false } = values;
  if (values.offline) return console.log(`✓ The files fit: ${listing.map(l => `${l.locale} with ${l.pictures.length} pictures`).join(', ')}. Apple was not asked.`);

  const api = connect(readKey(values.credentials)), app = await findApp(api), { open, first } = await versions(api, app);
  console.log(`📦 ${app.attributes.name}, version ${VERSION}${open ? '' : ' (new)'}`);
  if (open && open.attributes.versionString !== VERSION) console.log(`   change: the open version ${open.attributes.versionString} becomes ${VERSION}`);
  const version = commit ? await openVersion(api, app, open, VERSION) : open;

  // The name, the category and the privacy policy belong to the app, all else to its version.
  const { data: infos } = await api.get(`/v1/apps/${app.id}/appInfos`, { include: Object.keys(CATEGORY).join(',') }), info = infos.find(i => OPEN.includes(i.attributes.state)) ?? (commit ? null : infos[0]);
  if (!info) throw new Trouble('Nothing about this app can be changed at the moment. Is a version in review?');
  if (Object.entries(CATEGORY).some(([k, id]) => info.relationships?.[k]?.data?.id !== id)) {
    console.log('   change: category');
    if (commit) await api.patch(`/v1/appInfos/${info.id}`, { type: 'appInfos', id: info.id, relationships: Object.fromEntries(Object.entries(CATEGORY).map(([k, id]) => [k, { data: { type: 'appCategories', id } }])) });
  }
  // A new version brings its languages along, so they are asked for only now.
  const { data: about } = await api.get(`/v1/appInfos/${info.id}/appInfoLocalizations`, { limit: 200 }), said = version ? (await api.get(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`, { limit: 200 })).data : [];
  for (const l of listing) {
    console.log(`🌍 ${l.locale}: ${l.info.name}`);
    const { whatsNew, ...rest } = l.version;
    // Adding a language in one place can add it in the other as well, so the second list is asked for again.
    await texts(api, commit, { type: 'appInfoLocalizations', parent: { name: 'appInfo', type: 'appInfos', id: info.id }, list: about, locale: l.locale, wanted: l.info });
    const list = commit ? (await api.get(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`, { limit: 200 })).data : said;
    const id = await texts(api, commit, { type: 'appStoreVersionLocalizations', parent: { name: 'appStoreVersion', type: 'appStoreVersions', id: version?.id }, list, locale: l.locale, wanted: first ? rest : { ...rest, whatsNew } }); // the first version has no news
    pages.push(id);
    if (!values['skip-images']) { await pictures(api, commit, id, l.pictures); if (film) await preview(api, commit, id, film); }
  }
  if (!values['skip-images']) await banners(api, commit, app, wide, pages);
  const others = [...new Set([...about, ...said].map(l => l.attributes.locale))].filter(l => !(l in LANGUAGES));
  if (others.length) console.log(`⚠️  App Store Connect also has ${others.join(', ')}, which this listing does not fill in. The main language of the app is ${app.attributes.primaryLocale}.`);
  console.log(commit ? '🎉 The listing is in App Store Connect. Players see it once the version is out.' : '✓ Nothing was changed. Add --commit to do it.');
});
