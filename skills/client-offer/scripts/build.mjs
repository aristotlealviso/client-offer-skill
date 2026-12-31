#!/usr/bin/env node
// Build a one-page offer from offer.json: offer.html (phone-friendly web page) and a one-page Letter PDF.
// usage: node build.mjs <path/to/offer.json> [--out <dir>]
// The page shrinks itself (down to MIN_K) until it fits one Letter page. If it still does not fit,
// the script exits 1 and says how far over it is: cut words, do not shrink further.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

// With NODE_USE_SYSTEM_CA=1, Node checks every Mac keychain certificate before it can quit, about 15 seconds a run.
// This script makes no secure connections itself (Chrome loads the fonts), so run it again without the setting.
if (process.env.NODE_USE_SYSTEM_CA === '1') {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_SYSTEM_CA: '0' } });
  process.exit(r.status ?? 1);
}
const { chromium } = await import('playwright-core');

const MIN_K = 0.86;
const args = process.argv.slice(2);
const src = args.find(a => !a.startsWith('--'));
if (!src) { console.error('usage: node build.mjs <offer.json> [--out <dir>]'); process.exit(2); }
const outDir = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : dirname(src));
mkdirSync(outDir, { recursive: true });
const d = JSON.parse(readFileSync(src, 'utf8'));

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// **bold** is the only markup allowed in copy.
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const need = (v, name) => { if (v === undefined || v === null || v === '') { console.error(`offer.json is missing "${name}"`); process.exit(2); } return v; };

// Checks that keep the page honest.
const flat = JSON.stringify(d);
const problems = [];
if (/—/.test(flat)) problems.push('an em dash is in the copy (use a period, comma or colon)');
if (/\bvalue\b[^"]{0,20}\$\d|\$\d[\d,]*\s+value\b/i.test(flat)) problems.push('a "$X value" claim is in the copy (no invented dollar values)');
const tiers = need(d.tiers, 'tiers');
// One tier is allowed for a single-price offer.
if (tiers.length < 1 || tiers.length > 3) problems.push(`there are ${tiers.length} tiers (use 1 to 3)`);
if (tiers.filter(t => t.pick).length > 1) problems.push('more than one tier is marked "pick"');
if (problems.length) { console.error('Fix before building:\n- ' + problems.join('\n- ')); process.exit(2); }

const slug = need(d.slug, 'slug');
const pdfName = `${slug}-offer.pdf`;
const c = d.contact || {};
const contactRows = [
  c.preview && `<b>Your preview:</b> <a href="${esc(c.preview)}">${esc(c.preview.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`,
  c.channel && `<b>${esc(c.channel.label)}:</b> ${esc(c.channel.text)}`,
  c.email && `<b>Email:</b> <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`,
  c.phone && `<b>Phone:</b> <a href="tel:+1${esc(c.phone.replace(/\D/g, ''))}">${esc(c.phone)}</a>`,
].filter(Boolean).join('<br>\n      ');

const tierHtml = tiers.map((t, i) => `
    <article class="tier${t.pick ? ' tier--pick' : ''}">
      <p class="tier__n">${tiers.length === 1 ? 'The offer' : `Option ${i + 1}${t.pick ? ' · Where I\'d start' : ''}`}</p>
      <h3>${esc(need(t.name, 'tier.name'))}</h3>
      <p class="tier__for">${md(need(t.for, 'tier.for'))}</p>
      <ul>
${need(t.items, 'tier.items').map(x => `        <li>${md(x)}</li>`).join('\n')}
      </ul>
      <p class="tier__fix"><b>What it fixes</b>${md(need(t.fixes, 'tier.fixes'))}</p>
${t.price ? `      <p class="tier__price">${esc(t.price)} <span>${esc(t.unit || '')}</span></p>\n` : ''}${t.terms ? `      <p class="tier__terms">${md(t.terms)}</p>\n` : ''}    </article>`).join('\n');

const promises = d.promises || [];
const promiseHtml = promises.length ? `
  <section class="promise" style="--cols:${promises.length}">
${promises.map(p => `    <div class="promise__box${p.gold ? ' promise__box--gold' : ''}">
      <h2>${esc(p.title)}</h2>
      <p>${md(p.text)}</p>
    </div>`).join('\n')}
  </section>` : '';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(need(d.client, 'client'))}: offer from ${esc(need(d.from?.name, 'from.name'))}</title>
<link href="https://fonts.googleapis.com/css2?family=Saira+Extra+Condensed:wght@700;900&family=Cormorant+Garamond:ital,wght@1,500&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  @page { size: Letter; margin: 0; }
  * { box-sizing: border-box; }
  :root { --k: 1; --ink: #1c1710; --paper: #fbf6ea; --gold: #c98a1e; --gold-ink: #8a5a0c; --bright: #f2b84b; }
  html { margin: 0; background: var(--paper); }
  body { margin: 0 auto; width: 8.5in; min-height: 11in; color: var(--ink); font: 400 9.6pt/1.42 "Inter Tight", system-ui, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* The sheet is laid out at full size, then zoomed by --k so the whole page shrinks evenly. */
  .sheet { zoom: var(--k); width: calc(8.5in / var(--k)); min-height: calc(11in / var(--k)); padding: .42in .55in .34in; display: flex; flex-direction: column; background: var(--paper); }
  a { color: #6b4406; text-underline-offset: .15em; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid var(--ink); padding-bottom: .12in; }
  .kicker { font: 600 7.6pt/1 "Inter Tight"; letter-spacing: .18em; text-transform: uppercase; color: var(--gold-ink); margin: 0 0 .07in; }
  h1 { font: 900 31pt/.86 "Saira Extra Condensed"; text-transform: uppercase; margin: 0; letter-spacing: -.005em; }
  .from { text-align: right; font-size: 8.4pt; line-height: 1.35; white-space: nowrap; padding-left: .2in; }
  .from b { display: block; font: 700 13pt/1 "Saira Extra Condensed"; text-transform: uppercase; letter-spacing: .04em; }
  .lede { font: 500 italic 13.5pt/1.2 "Cormorant Garamond", serif; margin: .12in 0 .11in; }
  h2 { font: 700 13pt/1 "Saira Extra Condensed"; text-transform: uppercase; letter-spacing: .06em; margin: 0 0 .07in; color: var(--gold-ink); }
  .saw { display: grid; grid-template-columns: 1fr 1fr; gap: .04in .3in; margin: 0 0 .13in; padding: 0; list-style: none; }
  .saw li, .terms li { padding-left: .16in; position: relative; }
  .saw li::before, .terms li::before { content: ""; position: absolute; left: 0; top: .062in; width: .06in; height: .06in; background: var(--gold); border-radius: 50%; }
  b { font-weight: 600; }
  .tiers { display: grid; grid-template-columns: repeat(${tiers.length}, 1fr); gap: .14in; flex: 1; }
  .tier { border: 1px solid #1c171033; border-radius: .09in; padding: .14in .15in .12in; background: #fffdf7; display: flex; flex-direction: column; }
  .tier--pick { border: 2px solid var(--gold); background: #fff8e3; }
  .tiers--one .tier ul { columns: 2; column-gap: .3in; }
  .tiers--one .tier li { break-inside: avoid; }
  .tier__n { font: 600 7.4pt/1 "Inter Tight"; letter-spacing: .16em; text-transform: uppercase; color: var(--gold-ink); margin: 0 0 .05in; }
  .tier h3 { font: 900 21pt/.9 "Saira Extra Condensed"; text-transform: uppercase; margin: 0 0 .05in; }
  .tier__for { font: 500 italic 11pt/1.2 "Cormorant Garamond", serif; margin: 0 0 .06in; }
  .tier ul { margin: 0; padding: 0; list-style: none; }
  .tier li { padding: .03in 0 .03in .16in; position: relative; border-top: 1px solid #1c17101f; font-size: 8.8pt; line-height: 1.32; }
  .tier li::before { content: "+"; position: absolute; left: 0; color: var(--gold); font-weight: 600; }
  .tier__fix { margin: auto 0 0; padding-top: .1in; font-size: 8.5pt; line-height: 1.34; }
  .tier__fix b { display: block; font: 600 7.2pt/1 "Inter Tight"; letter-spacing: .14em; text-transform: uppercase; color: var(--gold-ink); margin-bottom: .04in; }
  .tier__price { margin: .07in 0 0; font: 900 23pt/1 "Saira Extra Condensed"; }
  .tier__price span { font: 600 7.6pt/1 "Inter Tight"; letter-spacing: .1em; text-transform: uppercase; color: var(--gold-ink); margin-left: .04in; }
  .tier__terms { margin: .03in 0 0; font-size: 8.2pt; line-height: 1.3; }
  .promise { display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: .14in; margin-top: .12in; }
  .promise__box { background: var(--ink); color: var(--paper); border-radius: .09in; padding: .11in .14in .1in; }
  .promise__box h2 { color: var(--bright); font-size: 11.5pt; margin-bottom: .05in; letter-spacing: .04em; }
  .promise__box p { margin: 0; font-size: 8.6pt; line-height: 1.34; }
  .promise__box--gold { background: var(--bright); color: var(--ink); }
  .promise__box--gold h2 { color: var(--ink); }
  .next { margin-top: .12in; display: grid; grid-template-columns: 1.25fr 1fr; gap: .3in; align-items: start; border-top: 2px solid var(--ink); padding-top: .1in; }
  .terms { margin: 0; padding: 0; list-style: none; font-size: 8.9pt; line-height: 1.34; }
  .terms li { padding-top: .025in; padding-bottom: .025in; }
  .terms li::before { top: .075in; }
  .contact { font-size: 9pt; line-height: 1.5; }
  .pdf { display: none; }
  .fine { margin: .08in 0 0; font-size: 7.3pt; color: #5c5244; }
  @media screen { .pdf { display: block; margin: .5rem 0 0; font-size: .9em; } }
  @media screen and (max-width: 700px) {
    body { width: auto; min-height: 0; font-size: 16px; line-height: 1.5; }
    .sheet { zoom: 1; width: auto; min-height: 0; padding: 1.4rem 1.1rem 1.6rem; }
    .top { display: block; }
    h1 { font-size: 2.9rem; }
    .kicker { font-size: .72rem; margin-bottom: .6rem; }
    .from { text-align: left; font-size: .9rem; padding: .7rem 0 0; white-space: normal; }
    .from b { font-size: 1.3rem; display: inline; margin-right: .4rem; }
    .lede { font-size: 1.4rem; margin: 1.1rem 0; }
    h2 { font-size: 1.35rem; margin-bottom: .6rem; }
    .saw { grid-template-columns: 1fr; gap: .55rem; margin-bottom: 1.4rem; }
    .saw li, .terms li { padding-left: 1rem; }
    .saw li::before, .terms li::before { top: .6em; width: .4rem; height: .4rem; }
    .tiers { grid-template-columns: 1fr; gap: 1rem; }
    .tiers--one .tier ul { columns: 1; }
    .tier { padding: 1.1rem 1.1rem 1.2rem; border-radius: .7rem; }
    .tier__n { font-size: .72rem; margin-bottom: .4rem; }
    .tier h3 { font-size: 2.3rem; margin-bottom: .3rem; }
    .tier__for { font-size: 1.25rem; margin-bottom: .7rem; }
    .tier li { font-size: 1rem; line-height: 1.45; padding: .5rem 0 .5rem 1.1rem; }
    .tier__fix { font-size: .95rem; padding-top: 1rem; margin-top: .4rem; }
    .tier__fix b { font-size: .7rem; margin-bottom: .3rem; }
    .tier__price { font-size: 2.6rem; margin-top: 1rem; }
    .tier__price span { font-size: .75rem; margin-left: .4rem; }
    .tier__terms { font-size: .95rem; margin-top: .3rem; }
    .promise { grid-template-columns: 1fr; gap: .8rem; margin-top: 1.2rem; }
    .promise__box { padding: 1.1rem 1.1rem 1.15rem; border-radius: .7rem; }
    .promise__box h2 { font-size: 1.45rem; margin-bottom: .45rem; }
    .promise__box p { font-size: 1rem; line-height: 1.45; }
    .next { grid-template-columns: 1fr; gap: 1.4rem; margin-top: 1.5rem; padding-top: 1.2rem; }
    .terms { font-size: 1rem; line-height: 1.45; }
    .terms li { padding-top: .3rem; padding-bottom: .3rem; }
    .contact { font-size: 1rem; line-height: 1.9; }
    .contact a { display: inline-block; padding: .2rem 0; }
    .fine { font-size: .8rem; margin-top: 1.2rem; }
  }
</style>
</head>
<body>
<div class="sheet">
  <header class="top">
    <div>
      <p class="kicker">For ${esc(d.client)} · ${esc(need(d.date, 'date'))}</p>
      <h1>${esc(need(d.headline, 'headline'))}</h1>
    </div>
    <div class="from"><b>${esc(d.from.name)}</b>${(d.from.lines || []).map(esc).join('<br>')}</div>
  </header>

  <p class="lede">${md(need(d.lede, 'lede'))}</p>

  <h2>${esc(d.sawTitle || 'What I saw from the outside')}</h2>
  <ul class="saw">
${need(d.saw, 'saw').map(x => `    <li>${md(x)}</li>`).join('\n')}
  </ul>

  <section class="tiers${tiers.length === 1 ? ' tiers--one' : ''}">${tierHtml}
  </section>
${promiseHtml}

  <section class="next">
    <div>
      <h2>${esc(d.termsTitle || 'How we start')}</h2>
      <ul class="terms">
${need(d.terms, 'terms').map(x => `        <li>${md(x)}</li>`).join('\n')}
      </ul>
    </div>
    <div class="contact">
      <h2>Reach me</h2>
      ${contactRows}
      <p class="pdf"><a href="${esc(pdfName)}">Open this page as a PDF</a></p>
    </div>
  </section>
  <p class="fine">${md(need(d.fine, 'fine'))}</p>
</div>
</body>
</html>
`;

// Fit to one Letter page, then write the files.
const PAGE = 1056; // 11in at 96dpi
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 816, height: PAGE } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
let k = 1, h = 0;
for (; k >= MIN_K - 1e-9; k = Math.round((k - 0.01) * 100) / 100) {
  h = await page.evaluate(v => { document.documentElement.style.setProperty('--k', v); return Math.ceil(document.querySelector('.sheet').getBoundingClientRect().height); }, k);
  if (h <= PAGE + 1) break;
}
if (h > PAGE + 1) {
  await browser.close();
  console.error(`Does not fit one page: ${h - PAGE}px over even at the smallest size (${MIN_K}). Cut words: shorten tier bullets, the "saw" list or the terms. Nothing was written.`);
  process.exit(1);
}
const fitted = html.replace(':root { --k: 1;', `:root { --k: ${k};`);
writeFileSync(join(outDir, 'offer.html'), fitted);
await page.setContent(fitted, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: join(outDir, pdfName), format: 'Letter', printBackground: true, preferCSSPageSize: true });
const pdfPages = (readFileSync(join(outDir, pdfName), 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
await page.screenshot({ path: join(outDir, 'offer-desktop.png') });
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 });
await phone.setContent(fitted, { waitUntil: 'networkidle' });
const sideways = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const phonePng = await phone.screenshot({ path: join(outDir, 'offer-phone.png'), fullPage: true });
// One readable sheet of the whole phone page: the long screenshot cut into columns, left to right.
const phoneH = await phone.evaluate(() => document.documentElement.scrollHeight);
const cols = 4, colH = Math.ceil(phoneH / cols);
const sheet = await browser.newPage({ viewport: { width: cols * 400, height: colH } });
await sheet.setContent(`<body style="margin:0;display:flex;gap:10px;background:#888">${Array.from({ length: cols }, (_, i) => `<div style="flex:none;width:390px;height:${colH}px;overflow:hidden"><img style="width:390px;display:block;margin-top:-${i * colH}px" src="data:image/png;base64,${phonePng.toString('base64')}"></div>`).join('')}</body>`);
await sheet.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
await sheet.screenshot({ path: join(outDir, 'offer-phone-sheet.png') });
// A picture of the real PDF, when poppler is installed.
const checkImages = ['offer-desktop.png', 'offer-phone-sheet.png'];
try { execFileSync('pdftoppm', ['-r', '110', '-png', '-singlefile', join(outDir, pdfName), join(outDir, 'offer-pdf')]); checkImages[0] = 'offer-pdf.png'; } catch {}
await browser.close();
console.log(JSON.stringify({ out: outDir, html: 'offer.html', pdf: pdfName, pdfPages, scale: k, bodyTextPt: +(9.6 * k).toFixed(1), phoneSidewaysPx: sideways, checkImages }, null, 1));
if (pdfPages !== 1) { console.error(`The PDF has ${pdfPages} pages, expected 1.`); process.exit(1); }
if (sideways > 0) { console.error(`The phone layout scrolls sideways by ${sideways}px.`); process.exit(1); }
