import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createContext, runInContext } from 'node:vm';
import path from 'node:path';
import { root, loadProtocols } from '../src/sources.mjs';
const layers = JSON.parse(await readFile(path.join(root, 'data/layers.json'), 'utf8'));

const build = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, encoding: 'utf8' });
const site = path.join(root, '_site');
const protocols = await loadProtocols();

async function htmlFiles(directory) {
  const found = [];
  for (const name of await readdir(directory)) {
    const file = path.join(directory, name);
    if ((await stat(file)).isDirectory()) found.push(...await htmlFiles(file));
    else if (name.endsWith('.html')) found.push(file);
  }
  return found;
}

test('the site builds', () => assert.equal(build.status, 0, build.stderr));

test('every protocol has an English and Turkish page with alternates and RFC links', async () => {
  for (const protocol of protocols) {
    // English edition
    const htmlEn = await readFile(path.join(site, protocol.id, 'index.html'), 'utf8');
    for (const field of protocol.fields) assert.ok(htmlEn.includes(`id="f-${field.key}"`), `en ${protocol.id}: ${field.key}`);
    if (protocol.layout.kind === 'standard') {
      const note = protocol.layout.mib ? 'Partially verified\\.' : 'Not machine-verified, source not read\\.';
      assert.match(htmlEn, new RegExp(`<p class="verified verified--manual"><strong>${note}</strong>`), `en ${protocol.id}`);
      assert.ok(htmlEn.includes('https://doi.org/10.1109/'), `en ${protocol.id}`);
    } else if (protocol.layout.kind === 'ieee') {
      assert.match(htmlEn, /<p class="verified">Field (names and widths|widths \(<code>[^<]+<\/code> bits?\), (?:type numbers, and )?values) (?:were compared against )?<a class="rfc-ref" href="https:\/\/[^"]+">(IEEE|MS-SMB2) /, `en ${protocol.id}`);
      assert.match(htmlEn, /licensed and not (?:included in this|stored in this) repository/, `en ${protocol.id}`);
      assert.doesNotMatch(htmlEn, /verified--manual/, `en ${protocol.id}`);
    } else {
      assert.ok(htmlEn.includes(`https://www.rfc-editor.org/rfc/rfc${protocol.layout.rfc}`), `en ${protocol.id}`);
      assert.doesNotMatch(htmlEn, /verified--manual/, `en ${protocol.id}`);
    }
    assert.match(htmlEn, /<html lang="en" data-route-language="en">/, `en ${protocol.id}`);
    assert.match(htmlEn, new RegExp(`<link rel="canonical" href="https://zaryob\\.github\\.io/wire/${protocol.id}/">`), `en ${protocol.id}`);
    assert.match(htmlEn, new RegExp(`<link rel="alternate" hreflang="en" href="https://zaryob\\.github\\.io/wire/${protocol.id}/" data-language-route="/wire/${protocol.id}/">`), `en ${protocol.id}`);
    assert.match(htmlEn, new RegExp(`<link rel="alternate" hreflang="tr" href="https://zaryob\\.github\\.io/wire/tr/${protocol.id}/" data-language-route="/wire/tr/${protocol.id}/">`), `en ${protocol.id}`);
    assert.match(htmlEn, /<select id="console-language-select"[^>]*><option value="tr" lang="tr">TR<\/option><option value="en" lang="en" selected>EN<\/option><\/select>/, `en ${protocol.id}`);

    // Turkish edition
    const htmlTr = await readFile(path.join(site, 'tr', protocol.id, 'index.html'), 'utf8');
    for (const field of protocol.fields) assert.ok(htmlTr.includes(`id="f-${field.key}"`), `tr ${protocol.id}: ${field.key}`);
    if (protocol.layout.kind === 'standard') {
      const note = protocol.layout.mib ? 'Kısmen doğrulandı\\.' : 'Makineyle doğrulanmadı, kaynağı okunmadı\\.';
      assert.match(htmlTr, new RegExp(`<p class="verified verified--manual"><strong>${note}</strong>`), `tr ${protocol.id}`);
      assert.ok(htmlTr.includes('https://doi.org/10.1109/'), `tr ${protocol.id}`);
    } else if (protocol.layout.kind === 'ieee') {
      assert.match(htmlTr, /<p class="verified">Alan (adları ve genişlikleri|genişlikleri \(<code>[^<]+<\/code> bit\), (?:tür numaraları ve )?değerler) <a class="rfc-ref" href="https:\/\/[^"]+">(IEEE|MS-SMB2) /, `tr ${protocol.id}`);
      assert.match(htmlTr, /metni lisanslı olduğu için depoda bulunmaz/, `tr ${protocol.id}`);
      assert.doesNotMatch(htmlTr, /verified--manual/, `tr ${protocol.id}`);
    } else {
      assert.ok(htmlTr.includes(`https://www.rfc-editor.org/rfc/rfc${protocol.layout.rfc}`), `tr ${protocol.id}`);
      assert.doesNotMatch(htmlTr, /verified--manual/, `tr ${protocol.id}`);
    }
    assert.match(htmlTr, /<html lang="tr" data-route-language="tr">/, `tr ${protocol.id}`);
    assert.match(htmlTr, new RegExp(`<link rel="canonical" href="https://zaryob\\.github\\.io/wire/tr/${protocol.id}/">`), `tr ${protocol.id}`);
    assert.match(htmlTr, new RegExp(`<link rel="alternate" hreflang="en" href="https://zaryob\\.github\\.io/wire/${protocol.id}/" data-language-route="/wire/${protocol.id}/">`), `tr ${protocol.id}`);
    assert.match(htmlTr, new RegExp(`<link rel="alternate" hreflang="tr" href="https://zaryob\\.github\\.io/wire/tr/${protocol.id}/" data-language-route="/wire/tr/${protocol.id}/">`), `tr ${protocol.id}`);
    assert.match(htmlTr, /<select id="console-language-select"[^>]*><option value="tr" lang="tr" selected>TR<\/option><option value="en" lang="en">EN<\/option><\/select>/, `tr ${protocol.id}`);
  }
});

test('the layer list page exists in both languages and lists every protocol once', async () => {
  const pages = [
    ['en', path.join(site, 'layers', 'index.html'), '/wire/'],
    ['tr', path.join(site, 'tr', 'katmanlar', 'index.html'), '/wire/tr/']
  ];
  for (const [lang, file, prefix] of pages) {
    const html = await readFile(file, 'utf8');
    for (const id of ['application', 'transport', 'network', 'link']) {
      assert.ok(html.includes(`id="${id}"`), `${lang} layer ${id}`);
    }
    for (const protocol of protocols) {
      const count = html.split(`href="${prefix}${protocol.id}/"`).length - 1;
      assert.equal(count, 1, `${lang} ${protocol.id} appears ${count} times`);
    }
  }
});

test('every layer link on a protocol page resolves to the layer list', async () => {
  for (const protocol of protocols) {
    for (const [lang, dir] of [['en', ''], ['tr', 'tr/']]) {
      const html = await readFile(path.join(site, dir, protocol.id, 'index.html'), 'utf8');
      const match = html.match(/<a class="layer-badge[^"]*" href="([^"]+)"/);
      assert.ok(match, `${lang} ${protocol.id} layer link`);
      const [href, fragment] = match[1].split('#');
      const target = path.join(site, href.replace(/^\/wire\//, ''), 'index.html');
      const targetHtml = await readFile(target, 'utf8');
      assert.ok(targetHtml.includes(`id="${fragment}"`), `${lang} ${protocol.id} -> ${match[1]}`);
    }
  }
});

test('shared console controls adapt to route language and follow alternate link routes', async () => {
  const listeners = [];
  const root = { lang: 'en', dataset: { routeLanguage: 'en' } };
  const linkTr = { dataset: { languageRoute: '/wire/tr/tcp/' } };
  const document = {
    documentElement: root,
    querySelector: selector => selector.includes('hreflang="tr"') ? linkTr : null,
    querySelectorAll: () => [],
    addEventListener: (_, callback) => listeners.push(callback),
  };
  const window = { addEventListener() {}, dispatchEvent() {} };
  const context = createContext({
    document, window, URL, location: { href: 'https://zaryob.github.io/wire/tcp/' },
    navigator: { languages: ['en-US'] },
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  for (const file of ['language.js', 'i18n.js']) {
    runInContext(await readFile(path.join(site, 'assets/console', file), 'utf8'), context);
  }
  listeners.forEach(callback => callback());
  assert.equal(root.dataset.uiLanguage, 'en');
  assert.equal(window.ZaryobI18n.t('Dark'), 'Dark');
  assert.equal(window.ZaryobI18n.t('Searching…'), 'Searching…');
});

test('translated field names appear in diagrams, tables and both search indexes', async () => {
  // Turkish edition
  const tcpTr = await readFile(path.join(site, 'tr/tcp/index.html'), 'utf8');
  assert.match(tcpTr, /data-field="sport"><span>Kaynak port<\/span>/);
  assert.match(tcpTr, /role="rowheader">Kaynak port<small class="field-source-name" lang="en">Source Port<\/small><\/th>/);
  assert.match(tcpTr, /aria-label="Sıra numaralarını eşzamanla \(SYN\)"><span>SYN<\/span>/);

  // English edition
  const tcpEn = await readFile(path.join(site, 'tcp/index.html'), 'utf8');
  assert.match(tcpEn, /data-field="sport"><span>Source Port<\/span>/);
  assert.match(tcpEn, /role="rowheader">Source Port<\/th>/);
  assert.match(tcpEn, /data-field="syn"><span>SYN<\/span>/);

  // Search index contains both languages
  const records = JSON.parse(await readFile(path.join(site, 'search.json'), 'utf8'));
  const tcpTrRecord = records.find(record => record.url === 'tr/tcp/');
  assert.ok(tcpTrRecord, 'Turkish search record exists');
  assert.equal(tcpTrRecord.lang, 'tr');
  assert.match(tcpTrRecord.text, /Kaynak port/);
  assert.match(tcpTrRecord.text, /güvenilir ve sıralı bir bayt akışı taşır/);

  const tcpEnRecord = records.find(record => record.url === 'tcp/');
  assert.ok(tcpEnRecord, 'English search record exists');
  assert.equal(tcpEnRecord.lang, 'en');
  assert.match(tcpEnRecord.text, /Source Port/);
  assert.match(tcpEnRecord.text, /reliable, ordered, and error-checked byte-stream/);

  // Localized summary, example packet, and notes on protocol pages
  assert.match(tcpTr, /<p class="lead">TCP \(Transmission Control Protocol\), uygulamalar arasında güvenilir ve sıralı bir bayt akışı taşır\./);
  assert.match(tcpTr, /192\.0\.2\.1 istemcisinden 198\.51\.100\.7 adresindeki HTTP sunucusunun 80 numaralı portuna giden TCP SYN segmenti\./);
  assert.match(tcpTr, /Sağlama toplamı, başlık ve veriyle birlikte bir sözde başlığı da kapsar/);
  assert.match(tcpTr, /<td role="cell" data-label="Açıklama ve kaynak"><p>Kaynak port numarası\./);

  assert.match(tcpEn, /<p class="lead">Transmission Control Protocol \(TCP, RFC 9293\) provides reliable, ordered, and error-checked byte-stream delivery/);
  assert.match(tcpEn, /A standard TCP SYN segment from client 192\.0\.2\.1 to HTTP server 198\.51\.100\.7 port 80/);
  assert.match(tcpEn, /Checksum covers a pseudo-header along with the header and data/);
  assert.match(tcpEn, /<td role="cell" data-label="Description and source"><p>Source port number\./);

  // Home pages have localized search terms on cards
  const homeTr = await readFile(path.join(site, 'tr/index.html'), 'utf8');
  assert.match(homeTr, /data-search="[^"]*kaynak port[^"]*"[^>]*><p class="protocol-card__path">~\/wire\/tcp<\/p>/);

  const homeEn = await readFile(path.join(site, 'index.html'), 'utf8');
  assert.match(homeEn, /data-search="[^"]*source port[^"]*"[^>]*><p class="protocol-card__path">~\/wire\/tcp<\/p>/);
});

test('local links and assets resolve', async () => {
  const missing = [];
  for (const file of await htmlFiles(site)) {
    const html = await readFile(file, 'utf8');
    for (const [, target] of html.matchAll(/(?:href|src)="(\/wire\/[^"?#]*)(?:[?#][^"]*)?"/g)) {
      let local = path.join(site, decodeURIComponent(target.slice('/wire/'.length)));
      if (target.endsWith('/')) local = path.join(local, 'index.html');
      try { await stat(local); } catch { missing.push(`${path.relative(site, file)} → ${target}`); }
    }
  }
  assert.deepEqual(missing, []);
});

test('in-page anchors on the bibliography exist', async () => {
  for (const langDir of ['', 'tr']) {
    const bibliography = await readFile(path.join(site, langDir, 'kaynakca/index.html'), 'utf8');
    for (const protocol of protocols) for (const ref of protocol.refs) {
      const anchor = Number.isInteger(ref) ? `rfc${ref}` : ref;
      assert.ok(bibliography.includes(`id="${anchor}"`), `${langDir}: ${anchor}`);
    }
  }
});

test('the home page states the share of machine-verified pages', async () => {
  const share = Math.round(100 * protocols.filter(protocol => protocol.layout.kind !== 'standard').length / protocols.length);

  const homeEn = await readFile(path.join(site, 'index.html'), 'utf8');
  assert.match(homeEn, new RegExp(`<strong class="stat-number">${share}%</strong>\\s*<span class="stat-label">Build Verification</span>`));

  const homeTr = await readFile(path.join(site, 'tr/index.html'), 'utf8');
  assert.match(homeTr, new RegExp(`<strong class="stat-number">%${share}</strong>\\s*<span class="stat-label">Derleme Doğrulaması</span>`));
});

test('top bar links are named by their visible text first', async () => {
  // English
  for (const file of ['index.html', 'tcp/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    const topbar = html.slice(html.indexOf('<header class="console-topbar">'), html.indexOf('</header>', html.indexOf('<header class="console-topbar">')));
    assert.doesNotMatch(topbar, /aria-label="(?!Location)/, file);
    assert.match(topbar, /<span>Protocols<\/span>\s*<span class="console-topbar__count">\d+<\/span>\s*<span class="console-sr-only">/);
    assert.match(topbar, /<span>Guide<\/span>\s*<span class="console-sr-only">/);
  }

  // Turkish
  for (const file of ['tr/index.html', 'tr/tcp/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    const topbar = html.slice(html.indexOf('<header class="console-topbar">'), html.indexOf('</header>', html.indexOf('<header class="console-topbar">')));
    assert.doesNotMatch(topbar, /aria-label="(?!Konum)/, file);
    assert.match(topbar, /<span>Protokoller<\/span>\s*<span class="console-topbar__count">\d+<\/span>\s*<span class="console-sr-only">/);
    assert.match(topbar, /<span>Kılavuz<\/span>\s*<span class="console-sr-only">/);
  }
});

test('every header search carries a key hint and "/" marks the protocol filter', async () => {
  for (const [homeFile, tcpFile] of [['index.html', 'tcp/index.html'], ['tr/index.html', 'tr/tcp/index.html']]) {
    const home = await readFile(path.join(site, homeFile), 'utf8');
    const tcp = await readFile(path.join(site, tcpFile), 'utf8');
    const headerSearch = html => html.match(/<button class="console-search-open"[\s\S]*?<\/button>/)[0];
    // theme.js writes Ctrl/⌘ K into the header hint on every page, so the home page carries it too.
    assert.match(headerSearch(home), /<kbd aria-hidden="true">\/<\/kbd>/);
    assert.match(home, /id="protocol-filter"[^>]*>\s*<kbd aria-hidden="true">\/<\/kbd>/);
    assert.match(headerSearch(tcp), /<kbd aria-hidden="true">\/<\/kbd>/);
  }
});

test('32-bit diagrams also carry a 16-bit half-row layout with one focusable link per field', async () => {
  for (const protocol of protocols) {
    for (const langDir of ['', 'tr']) {
      const html = await readFile(path.join(site, langDir, protocol.id, 'index.html'), 'utf8');
      const start = html.indexOf('<div class="bits bits--split"');
      if (protocol.rowBits !== 32) { assert.equal(start, -1, `${langDir} ${protocol.id}`); continue; }
      assert.ok(start > 0, `${langDir} ${protocol.id}`);
      const split = html.slice(start, html.indexOf('</div>\n  </div>', start));
      const cells = [...split.matchAll(/<a class="bit-cell([^"]*)"[^>]*data-field="([^"]+)"([^>]*)>/g)];
      const focusable = cells.filter(([, , , rest]) => !rest.includes('tabindex="-1"')).map(([, , key]) => key);
      assert.deepEqual(focusable, protocol.fields.map(field => field.key), `${langDir} ${protocol.id}`);
      for (const [, classes, , rest] of cells) if (classes.includes('bit-cell--continued')) assert.match(rest, /aria-hidden="true" tabindex="-1"/, `${langDir} ${protocol.id}`);
      for (const [, ruler] of split.matchAll(/bits-ruler--half" aria-hidden="true">((?:<span[^>]*>\d+<\/span>){16})/g)) {
        const bits = [...ruler.matchAll(/>(\d+)</g)].map(match => Number(match[1]));
        assert.ok([0, 16].includes(bits[0]) && bits.every((bit, i) => bit === bits[0] + i), `${langDir} ${protocol.id}: ${bits}`);
      }
    }
  }
});

test('field table cells carry their column header for the phone card layout', async () => {
  const enExpected = ['Field', 'Bits', 'Width', 'Example', 'Description and source'];
  const trExpected = ['Alan', 'Bit', 'Genişlik', 'Örnek', 'Açıklama ve kaynak'];

  for (const protocol of protocols) {
    // English
    const htmlEn = await readFile(path.join(site, protocol.id, 'index.html'), 'utf8');
    const tableEn = htmlEn.slice(htmlEn.indexOf('<table class="fields fields--cards" role="table">'), htmlEn.indexOf('</table>', htmlEn.indexOf('fields--cards')));
    const headersEn = [...tableEn.matchAll(/<th scope="col" role="columnheader">([^<]+)<\/th>/g)].map(match => match[1]);
    assert.deepEqual(headersEn, enExpected, `en ${protocol.id}`);
    const rowsEn = [...tableEn.matchAll(/<tr id="f-([^"]+)" data-field="\1" tabindex="0" role="row"><th scope="row" role="rowheader">[\s\S]*?<\/tr>/g)];
    assert.equal(rowsEn.length, protocol.fields.length, `en ${protocol.id}`);
    for (const [row] of rowsEn) assert.deepEqual([...row.matchAll(/<td[^>]* role="cell" data-label="([^"]+)"/g)].map(match => match[1]), headersEn.slice(1), `en ${protocol.id}`);

    // Turkish
    const htmlTr = await readFile(path.join(site, 'tr', protocol.id, 'index.html'), 'utf8');
    const tableTr = htmlTr.slice(htmlTr.indexOf('<table class="fields fields--cards" role="table">'), htmlTr.indexOf('</table>', htmlTr.indexOf('fields--cards')));
    const headersTr = [...tableTr.matchAll(/<th scope="col" role="columnheader">([^<]+)<\/th>/g)].map(match => match[1]);
    assert.deepEqual(headersTr, trExpected, `tr ${protocol.id}`);
    const rowsTr = [...tableTr.matchAll(/<tr id="f-([^"]+)" data-field="\1" tabindex="0" role="row"><th scope="row" role="rowheader">[\s\S]*?<\/tr>/g)];
    assert.equal(rowsTr.length, protocol.fields.length, `tr ${protocol.id}`);
    for (const [row] of rowsTr) assert.deepEqual([...row.matchAll(/<td[^>]* role="cell" data-label="([^"]+)"/g)].map(match => match[1]), headersTr.slice(1), `tr ${protocol.id}`);
  }
});

test('16-bit diagrams can switch to the narrower half-row column width', async () => {
  const style = await readFile(path.join(site, 'style.css'), 'utf8');
  assert.match(style, /\.bits-diagram-wrap--16 \.bits \{ min-width: calc\(var\(--cols\) \* max\(18px, 1rem\)\); \}/);
  assert.match(style, /\.bits--split \{ min-width: calc\(var\(--cols\) \* max\(18px, 1rem\)\); \}/);
  for (const protocol of protocols) {
    const html = await readFile(path.join(site, protocol.id, 'index.html'), 'utf8');
    assert.equal(html.includes('bits-diagram-wrap--16'), protocol.rowBits === 16, protocol.id);
  }
});

test('every page has exactly one breadcrumb navigation landmark', async () => {
  for (const file of await htmlFiles(site)) {
    const html = await readFile(file, 'utf8');
    if (!html.includes('class="console-topbar"')) continue;
    const isTr = file.includes('/tr/');
    const label = isTr ? 'Konum' : 'Location';
    assert.equal([...html.matchAll(new RegExp(`aria-label="${label}"`, 'g'))].length, 1, path.relative(site, file));
    assert.match(html, new RegExp(`<nav class="console-topbar__crumbs" aria-label="${label}">`), path.relative(site, file));
  }
});

test('the field table region is focusable without script and drops its Tab stop only when it does not scroll', async () => {
  const app = await readFile(path.join(site, 'app.js'), 'utf8');
  assert.match(app, /region\.scrollWidth > region\.clientWidth \+ 1\) region\.setAttribute\('tabindex', '0'\)/);
  assert.match(app, /else if \(document\.activeElement !== region\) region\.removeAttribute\('tabindex'\)/);
  for (const protocol of protocols) {
    const html = await readFile(path.join(site, protocol.id, 'index.html'), 'utf8');
    assert.match(html, /<div class="table-scroll" tabindex="0" role="region" aria-label="[^"]+"><table class="fields fields--cards"/, protocol.id);
  }
});

test('anchor targets rely on the shared scroll padding and keep their highlight', async () => {
  const style = await readFile(path.join(site, 'style.css'), 'utf8');
  assert.doesNotMatch(style, /scroll-margin-top\s*:/);
  assert.match(style, /table\.fields tbody tr:target \{/);
  assert.match(style, /\.bibliography > li:target \{/);
});

test('sideways-scrolling tables get the edge fade used by code blocks', async () => {
  const style = await readFile(path.join(site, 'style.css'), 'utf8');
  const app = await readFile(path.join(site, 'app.js'), 'utf8');
  // The accent edge is a 2px gradient layer on the fade, not a box-shadow (the suite uses none).
  assert.match(style, /\.table-scroll-fade--end \{[^}]*color-mix\(in srgb, var\(--accent\) 55%, transparent\)\) right \/ 2px 100% no-repeat, linear-gradient\(to left, var\(--surface\)/);
  assert.match(style, /\.table-scroll-fade--start \{[^}]*color-mix\(in srgb, var\(--accent\) 55%, transparent\)\) left \/ 2px 100% no-repeat, linear-gradient\(to right, var\(--surface\)/);
  assert.doesNotMatch(style, /box-shadow:\s*(?!none)/);
  assert.match(app, /document\.querySelectorAll\('\.table-scroll'\)/);
  assert.match(app, /table-scroll-frame--fade-end', overflow && box\.scrollLeft < hidden - 1/);
  for (const file of ['kilavuz/index.html', 'yontem/index.html', 'tr/kilavuz/index.html', 'tr/yontem/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    assert.ok(html.includes('<div class="table-scroll"'), file);
    assert.doesNotMatch(html, /fields--cards/, file);
  }
});

test('every diagram also carries an 8-bit quarter-row layout with one focusable link per field', async () => {
  for (const protocol of protocols) {
    // English
    const htmlEn = await readFile(path.join(site, protocol.id, 'index.html'), 'utf8');
    const startEn = htmlEn.indexOf('<div class="bits bits--quarter" style="--cols:8">');
    assert.ok(startEn > 0, `en ${protocol.id}`);
    const blockEn = htmlEn.slice(startEn, htmlEn.indexOf('\n    </div>', startEn));
    const cellsEn = [...blockEn.matchAll(/<a class="bit-cell([^"]*)"[^>]*data-field="([^"]+)"([^>]*)>(?:<span>([^<]*)<\/span>)/g)];
    const focusableEn = cellsEn.filter(([, , , rest]) => !rest.includes('tabindex="-1"')).map(([, , key]) => key);
    assert.deepEqual(focusableEn, protocol.fields.map(field => field.key), `en ${protocol.id}`);
    for (const [, classes, , rest, label] of cellsEn) if (classes.includes('bit-cell--continued')) {
      assert.match(rest, /aria-hidden="true" tabindex="-1"/, `en ${protocol.id}`);
      assert.match(label, / \(cont\.\)$/, `en ${protocol.id}`);
    }

    // Turkish
    const htmlTr = await readFile(path.join(site, 'tr', protocol.id, 'index.html'), 'utf8');
    const startTr = htmlTr.indexOf('<div class="bits bits--quarter" style="--cols:8">');
    assert.ok(startTr > 0, `tr ${protocol.id}`);
    const blockTr = htmlTr.slice(startTr, htmlTr.indexOf('\n    </div>', startTr));
    const cellsTr = [...blockTr.matchAll(/<a class="bit-cell([^"]*)"[^>]*data-field="([^"]+)"([^>]*)>(?:<span>([^<]*)<\/span>)/g)];
    const focusableTr = cellsTr.filter(([, , , rest]) => !rest.includes('tabindex="-1"')).map(([, , key]) => key);
    assert.deepEqual(focusableTr, protocol.fields.map(field => field.key), `tr ${protocol.id}`);
    for (const [, classes, , rest, label] of cellsTr) if (classes.includes('bit-cell--continued')) {
      assert.match(rest, /aria-hidden="true" tabindex="-1"/, `tr ${protocol.id}`);
      assert.match(label, / \(devam\)$/, `tr ${protocol.id}`);
    }
  }
  const style = await readFile(path.join(site, 'style.css'), 'utf8');
  assert.match(style, /@container bits-diagram \(width < 288px\) or \(width < 18rem\) \{/);
});

test('the home page carries the Layers section, linked from every page, and the old address forwards to it', async () => {
  // English home
  const homeEn = await readFile(path.join(site, 'index.html'), 'utf8');
  for (const id of ['ipv4', 'udp', 'dns', 'tls', 'ssh', 'snmp', 'smb2']) assert.ok(homeEn.includes(`href="/wire/${id}/"`), id);
  for (const key of ['link', 'network', 'transport', 'application']) assert.match(homeEn, new RegExp(`<section class="layer layer--${key}" id="tcpip-${key}"`), key);
  for (const id of ['layers', 'katmanlar', 'encap-title', 'osi-1', 'osi-7', 'common-title']) assert.ok(homeEn.includes(`id="${id}"`), id);
  assert.equal((homeEn.match(/<details class="layers-group">/g) ?? []).length, layers.groups.length, 'one collapsible group per summary group');
  assert.doesNotMatch(homeEn, /protocol-card__meta|layer-pill/);
  assert.match(homeEn, /<li class="protocol-card protocol-card--compact protocol-card--network" data-layer="network" data-search="[^"]*checksum[^"]*"><p class="protocol-card__path">~\/wire\/ipv4<\/p><h3><a href="\/wire\/ipv4\/">/);

  for (const file of ['index.html', 'tcp/index.html', 'kilavuz/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    assert.match(html, /<a href="\/wire\/layers\/" class="console-topbar__link">/, file);
    assert.doesNotMatch(html, /href="\/wire\/katmanlar\//, file);
  }
  assert.ok(homeEn.includes('href="/wire/layers/"'), 'home links the layer list');

  // Turkish home
  const homeTr = await readFile(path.join(site, 'tr/index.html'), 'utf8');
  for (const id of ['ipv4', 'udp', 'dns', 'tls', 'ssh', 'snmp', 'smb2']) assert.ok(homeTr.includes(`href="/wire/tr/${id}/"`), `tr ${id}`);
  assert.ok(homeTr.includes('href="/wire/tr/katmanlar/"'), 'tr home links the layer list');
  for (const file of ['tr/index.html', 'tr/tcp/index.html', 'tr/kilavuz/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    assert.match(html, /<a href="\/wire\/tr\/katmanlar\/" class="console-topbar__link">/, file);
  }

  const tcpEn = await readFile(path.join(site, 'tcp/index.html'), 'utf8');
  assert.match(tcpEn, /<a class="layer-badge layer-badge--transport" href="\/wire\/layers\/#transport">/);

  const tcpTr = await readFile(path.join(site, 'tr/tcp/index.html'), 'utf8');
  assert.match(tcpTr, /<a class="layer-badge layer-badge--transport" href="\/wire\/tr\/katmanlar\/#transport">/);

  const old = await readFile(path.join(site, 'katmanlar/index.html'), 'utf8');
  assert.match(old, /<meta name="robots" content="noindex">/);
  assert.match(old, /location\.replace\("\/wire\/" \+ \(location\.hash \|\| "#layers"\)\)/);

  const listTr = await readFile(path.join(site, 'tr/katmanlar/index.html'), 'utf8');
  for (const id of ['application', 'transport', 'network', 'link']) assert.ok(listTr.includes(`id="${id}"`), id);

  const sitemap = await readFile(path.join(site, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/zaryob\.github\.io\/wire\/layers\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/zaryob\.github\.io\/wire\/tr\/katmanlar\/<\/loc>/);
});

test('sitemap URLs carry a lastmod date from git history', async () => {
  const sitemap = await readFile(path.join(site, 'sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(match => match[1]);
  assert.ok(urls.length > 0);
  const gitAvailable = spawnSync('git', ['log', '-1', '--format=%cs'], { cwd: root, encoding: 'utf8' }).status === 0;
  for (const entry of urls) {
    const loc = entry.match(/<loc>([^<]+)<\/loc>/)[1];
    const dates = [...entry.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map(match => match[1]);
    assert.ok(dates.length <= 1, loc);
    for (const date of dates) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/, loc);
      assert.ok(!Number.isNaN(Date.parse(date)), loc);
    }
    if (gitAvailable) assert.equal(dates.length, 1, `${loc} has no lastmod`);
  }
  const tcp = urls.find(entry => entry.includes('<loc>https://zaryob.github.io/wire/tcp/</loc>'));
  if (gitAvailable) {
    const expected = spawnSync('git', ['log', '-1', '--format=%cs', '--', 'data/protocols/tcp.json', 'src/translations.mjs'], { cwd: root, encoding: 'utf8' }).stdout.trim();
    if (expected) assert.match(tcp, new RegExp(`<lastmod>${expected}</lastmod>`));
  }
});

test('indexable pages carry valid JSON-LD with the expected types', async () => {
  const types = file => [...file.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => {
    assert.doesNotMatch(match[1], /</, 'JSON-LD must escape <');
    return JSON.parse(match[1]);
  });
  for (const [file, lang] of [['index.html', 'en'], ['tr/index.html', 'tr']]) {
    const [website, ...rest] = types(await readFile(path.join(site, file), 'utf8'));
    assert.equal(rest.length, 0, file);
    assert.equal(website['@type'], 'WebSite', file);
    assert.equal(website.inLanguage, lang);
    assert.equal(website.url, lang === 'tr' ? 'https://zaryob.github.io/wire/tr/' : 'https://zaryob.github.io/wire/');
    assert.deepEqual(website.author, { '@type': 'Person', name: 'Süleyman Poyraz', url: 'https://zaryob.github.io/' });
    assert.ok(website.description);
  }
  for (const [file, canonical, crumbs] of [
    ['tcp/index.html', 'https://zaryob.github.io/wire/tcp/', ['Home', 'Transport', 'TCP Header']],
    ['tr/buses/can/analyzer/index.html', 'https://zaryob.github.io/wire/tr/buses/can/analyzer/', ['Ana sayfa', 'Veri Yolu Atlası', 'CAN Kayıt Analiz Aracı']],
    ['kilavuz/index.html', 'https://zaryob.github.io/wire/kilavuz/', null]
  ]) {
    const html = await readFile(path.join(site, file), 'utf8');
    const data = types(html);
    const article = data.find(item => item['@type'] === 'TechArticle');
    const breadcrumbs = data.find(item => item['@type'] === 'BreadcrumbList');
    assert.ok(article && breadcrumbs, file);
    assert.equal(article.url, canonical, file);
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), file);
    assert.equal(article.isPartOf['@type'], 'WebSite');
    assert.equal(article.author.name, 'Süleyman Poyraz');
    assert.ok(article.headline && article.description, file);
    const items = breadcrumbs.itemListElement;
    assert.equal(items.at(-1).item, canonical, file);
    items.forEach((item, index) => assert.equal(item.position, index + 1));
    if (crumbs) assert.deepEqual(items.map(item => item.name), crumbs, file);
  }
  for (const file of ['404.html', 'lisanslar/index.html', 'katmanlar/index.html']) {
    assert.doesNotMatch(await readFile(path.join(site, file), 'utf8'), /application\/ld\+json/, file);
  }
});

test('pages share a 1200x630 social card with absolute URLs', async () => {
  const card = await readFile(path.join(root, 'public/social-card.png'));
  assert.equal(card.readUInt32BE(16), 1200);
  assert.equal(card.readUInt32BE(20), 630);
  const image = 'https://zaryob.github.io/wire/social-card.png';
  for (const file of ['index.html', 'tr/index.html', 'tcp/index.html', 'buses/can/index.html', 'tr/kaynakca/index.html']) {
    const html = await readFile(path.join(site, file), 'utf8');
    assert.ok(html.includes(`<meta property="og:image" content="${image}">`), file);
    assert.ok(html.includes('<meta property="og:image:width" content="1200">'), file);
    assert.ok(html.includes('<meta property="og:image:height" content="630">'), file);
    assert.match(html, /<meta property="og:image:alt" content="[^"]+">/, file);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), file);
    assert.ok(html.includes(`<meta name="twitter:image" content="${image}">`), file);
  }
});

test('licence pages stay out of the index and the sitemap', async () => {
  const sitemap = await readFile(path.join(site, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(sitemap, /lisanslar|licenses/);
  for (const file of ['lisanslar/index.html', 'tr/lisanslar/index.html', 'licenses/index.html']) {
    assert.match(await readFile(path.join(site, file), 'utf8'), /<meta name="robots" content="noindex, follow">/, file);
  }
});

test('indexable pages have distinct titles', async () => {
  const seen = new Map();
  for (const file of await htmlFiles(site)) {
    const html = await readFile(file, 'utf8');
    if (/<meta name="robots" content="noindex/.test(html)) continue;
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1] ?? file;
    if (seen.has(title)) assert.equal(seen.get(title), canonical, `duplicate title "${title}"`);
    seen.set(title, canonical);
  }
});

test('English pages carry no Turkish text', async () => {
  const { groupTitlesEn, sourceUseEn, layoutNotesEn } = await import('../src/translations.mjs');
  const { bibliography, standards } = await import('../src/sources.mjs');
  for (const group of layers.groups) assert.ok(groupTitlesEn[group.title], `groupTitlesEn: ${group.title}`);
  for (const entry of [...bibliography.entries, ...standards.entries]) assert.ok(sourceUseEn[entry.number ?? entry.id], `sourceUseEn: ${entry.number ?? entry.id}`);
  for (const protocol of protocols) if (protocol.layout.note) assert.ok(layoutNotesEn[protocol.id], `layoutNotesEn: ${protocol.id}`);

  // Author names in citations and the copyright line are proper names, not Turkish prose.
  const names = /Süleyman Poyraz|M\. Tüxen/g;
  const turkish = /[ğşıİĞŞöüçÖÜÇ]|(?<![\p{L}\d'’./-])(?:ve|ile|veya|olarak|bir|sekizli|bayt|katman|kaynak)(?![\p{L}\d'’/-])/u;
  const english = (await htmlFiles(site)).filter(file => !path.relative(site, file).startsWith(`tr${path.sep}`));
  assert.ok(english.length > 60);
  for (const file of english) {
    const html = (await readFile(file, 'utf8'))
      .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
      .replace(/<option[^>]*>[^<]*<\/option>/g, '')
      .replace(/aria-label="Language \/ Dil"/g, '')
      .replace(names, '');
    assert.ok(!/\slang="tr"/.test(html), `${path.relative(site, file)}: Turkish-tagged content`);
    const visible = [...html.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map(match => match[1])
      .concat(html.replace(/<[^>]+>/g, '\n').split('\n'));
    for (const text of visible) assert.ok(!turkish.test(text), `${path.relative(site, file)}: ${text.slice(0, 120)}`);
  }
});
