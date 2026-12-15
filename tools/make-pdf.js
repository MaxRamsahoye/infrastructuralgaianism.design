#!/usr/bin/env node
// Render the article as Infrastructural Gaianism.pdf (named after the
// article, so that it saves under its title however the browser fetches it),
// the file the PDF icon on the Article page downloads.
//
// Usage (from the repository root): node tools/make-pdf.js
// Needs Playwright (NODE_PATH=$(npm root -g) where it is installed globally)
// and a Chromium (PLAYWRIGHT_BROWSERS_PATH, or CHROMIUM=/path/to/chromium).
//
// The article's header and sections are lifted out of index.html into a
// plain document set for print: one column, the site's typefaces, no bands,
// buttons or menus, the site's name and page numbers in the margins. Run it again whenever the
// article changes.
//
// The same maker as historybeginsagain.ai (tools/make-pdf.js), in this
// site's colours: the greens of version 1.0: its deep green band with white text, and green links. The essay's
// notes are its citations, so they print as numbered notes at the end.
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'Infrastructural Gaianism.pdf');

const CSS = `
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-RomanOSF.woff2') format('woff2'); font-weight: 400; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-SemiBoldOSF.woff2') format('woff2'); font-weight: 600; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/et-book/et-book-bold-line-figures.woff') format('woff'); font-weight: 700; font-style: normal; }
  @font-face { font-family: 'ET Bembo'; src: url('fonts/ETBembo-DisplayItalic.woff2') format('woff2'); font-weight: 400; font-style: italic; }
  /* the site's name and page numbers in the page margins, in IBM Plex as
     on the site; on the first page its name in the top right corner too */
  @page {
    size: A4;
    margin: 24mm 24mm 22mm;
    @bottom-left { content: 'infrastructuralgaianism.design'; font-family: 'IBM Plex Sans', sans-serif; font-size: 8pt; color: #16a34a; vertical-align: middle; }
    @bottom-right { content: counter(page); font-family: 'IBM Plex Sans', sans-serif; font-size: 8pt; color: #777; vertical-align: middle; }
  }
  @page :first {
    @top-right { content: 'Infrastructural\\A Gaianism'; white-space: pre; font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; font-size: 10pt; line-height: 1.15; letter-spacing: 0.06em; text-transform: uppercase; text-align: right; vertical-align: bottom; padding-bottom: 2mm; color: #000; }
  }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: 'ET Bembo', Georgia, serif; font-size: 13.5pt; line-height: 1.42; color: #000; }
  a { color: #16a34a; text-decoration: none; }
  .amp { font-style: normal; }
  /* the title on a page of its own, a little below the middle */
  .title-page { padding-top: 92mm; break-after: page; }
  /* set as on the site, in proportion: the author in grey IBM Plex, the
     title in Inter Bold (its second line the width of the text), the
     subtitle in semibold ET Bembo */
  .author { margin: 0 0 18pt; font-family: 'IBM Plex Sans', sans-serif; font-size: 10pt; color: #8c8c8c; }
  .author a { color: inherit; }
  h1 { margin: 0 0 14pt; font-family: 'Inter', sans-serif; font-weight: 700; letter-spacing: -0.02em; font-size: 29pt; line-height: 1.08; }
  h1 .title-line { display: block; white-space: nowrap; }
  h1 .title-after { margin-top: 2pt; font-size: 0.72em; font-weight: 400; letter-spacing: -0.01em; }
  .subtitle { margin: 0; font-weight: 600; font-size: 14.5pt; line-height: 1.3; }
  section { margin: 0 0 8pt; }
  h2 { margin: 28pt 0 9pt; font-size: 20pt; font-weight: 600; line-height: 1.2; break-after: avoid; break-inside: avoid; }
  h3 { margin: 20pt 0 7pt; font-size: 15.5pt; font-weight: 600; font-style: italic; break-after: avoid; }
  h4, h5 { margin: 16pt 0 5pt; font-size: 13.5pt; font-weight: 600; break-after: avoid; }
  p { margin: 0 0 9pt; orphans: 3; widows: 3; }
  /* the sections in the site's band (the Overview, then Context and Contents
     together) on pages of their own in its green, edge to edge, their text
     centred on the page */
  @page band { margin: 0; background: #15803d; @bottom-left { content: none; } @bottom-right { content: none; } }
  .band-page {
    page: band; break-before: page; break-inside: avoid;
    box-sizing: border-box; min-height: 296.5mm; padding: 24mm;
    display: flex; flex-direction: column; justify-content: center;
    background: #15803d; color: #ffffff;
  }
  .band-page a { color: inherit; text-decoration: underline; text-underline-offset: 2pt; }
  /* a little smaller than the article's text, so that the Overview keeps to its page */
  .band-page { font-size: 12pt; line-height: 1.38; }
  .band-page h2 { font-size: 18pt; }
  .band-page section + section { margin-top: 26pt; }
  .band-page h2 { margin-top: 0; }
  .band-page section > :last-child { margin-bottom: 0; }
  /* the darker band of the site (Context): edge to edge across its page, in
     the darker shade of the green */
  .band-page section.band-alt { margin: 0 -24mm; padding: 16mm 24mm; background: #116932; }
  /* first on its page, it runs up to the top edge: the top of the page, not
     a band across it, and what follows sits below it rather than centred */
  .band-page:has(> section.band-alt:first-child) { justify-content: flex-start; }
  .band-page > section.band-alt:first-child { margin-top: -24mm; padding-top: 30mm; padding-bottom: 20mm; }
  .band-page section.band-alt + section { margin-top: 38pt; }
  /* room under the keywords before the Context band */
  .band-page #overview + section.band-alt { margin-top: 52pt; }
  /* the article proper starts on a page of its own */
  .article-start { break-before: page; }
  .article-start > h2:first-child { margin-top: 0; }
  .overview-keywords { margin-top: 26pt; font-family: 'IBM Plex Sans', sans-serif; font-size: 9pt; letter-spacing: 0.02em; }
  ul { margin: 6pt 0 10pt; padding: 0; list-style: none; }
  li { margin: 0 0 4pt; padding-left: 1.3em; text-indent: -1.3em; }
  .live-list > li::before { content: '\\2014\\00a0\\00a0'; }
  .live-sub { margin: 4pt 0 0; }
  .live-sub li::before { content: '\\25CB\\00a0\\00a0'; font-size: 0.75em; vertical-align: 0.1em; }
  #contents .live-list:not(.live-sub) { font-family: 'IBM Plex Sans', sans-serif; font-size: 10.5pt; }
  #contents .live-sub { font-size: 9pt; }
  hr { border: 0; border-top: 0.75pt solid #999; margin: 16pt 0; }
  /* in the band, the list dashes are white, as on the site */
  .band-page .live-list > li::before { color: #fff; }
  /* quotations, set in from a rule */
  blockquote { margin: 10pt 0 12pt; padding-left: 14pt; border-left: 1pt solid #000; font-size: 12pt; }
  blockquote p:last-child { margin-bottom: 0; }
  /* the epigraphs, as on the site: italic, set in, their sources below in small type */
  .epigraph { margin: 0 0 22pt 2em; }
  .epigraph blockquote { margin: 0; padding: 0; border: 0; font-size: 15pt; line-height: 1.38; font-style: italic; }
  .epigraph blockquote strong { font-style: italic; }
  .epigraph figcaption { margin-top: 5pt; font-family: 'IBM Plex Sans', sans-serif; font-size: 8.5pt; color: #777; }
  .epigraph + p { margin-top: 30pt; }
  /* the quotations in the notes, set off on lines of their own */
  .sn-q { display: block; margin: 3pt 0 3pt 1.2em; font-style: italic; }
  /* the artwork: the galleries two to a row, as on the site (an odd first
     picture across the row), kept whole on a page */
  .gallery { display: grid; grid-template-columns: 1fr 1fr; gap: 4pt; margin: 8pt 0 14pt; break-inside: avoid; }
  .gallery a { display: block; }
  .gallery img { display: block; width: 100%; height: 44mm; object-fit: cover; }
  .gallery a:first-child:nth-last-child(odd) { grid-column: 1 / -1; }
  .gallery a:first-child:nth-last-child(odd) img { height: 70mm; }
  /* a gallery on a page of its own fills it, its pictures in equal rows */
  .gallery-page { break-before: page; break-after: page; }
  .gallery-page .gallery { height: 248mm; margin: 0; grid-auto-rows: 1fr; gap: 5pt; }
  .gallery-page .gallery a { min-height: 0; }
  .gallery-page .gallery img,
  .gallery-page .gallery a:first-child:nth-last-child(odd) img { height: 100%; }
  .gallery-page + section > h2:first-child { margin-top: 0; }
  /* the two banded sections of the site, on their washes of colour */
  section.ig-band { margin: 10pt -8mm; padding: 8mm; }
  #human-reasons { background: #dcedde; }
  #node-yellowteaming { background: #fdf6e3; }
  #node-yellowteaming figure.quote { background: #fff2cc; padding: 6pt 8pt; }
  section.ig-band > h2:first-child { margin-top: 0; }
  figure.quote { margin: 10pt 0 12pt; }
  figure.quote blockquote { margin: 0; }
  figure.quote figcaption { margin-top: 4pt; padding-left: 15pt; font-size: 11pt; color: #555; }
  ol { margin: 6pt 0 10pt; padding-left: 1.6em; }
  ol li { padding-left: 0.2em; text-indent: 0; }
  .dash-list > li::before { content: '\\2014\\00a0\\00a0'; }
  /* the notes, numbered as in the text, at the end */
  .fn { font-family: 'IBM Plex Sans', sans-serif; font-size: 0.55em; vertical-align: super; line-height: 0; color: #16a34a; }
  .notes { break-before: page; font-size: 11pt; line-height: 1.4; }
  .notes ol { margin: 0; padding-left: 1.6em; }
  .notes li { margin: 0 0 5pt; padding-left: 0.2em; text-indent: 0; }
  .notes li::before { content: none; }
`;

(async () => {
  const exe = process.env.CHROMIUM || (process.env.PLAYWRIGHT_BROWSERS_PATH ? path.join(process.env.PLAYWRIGHT_BROWSERS_PATH, 'chromium') : undefined);
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  // without its scripts, so the notes are read whole (not folded behind Read more)
  const page = await browser.newPage({ javaScriptEnabled: false });
  // read the article out of the page as it is written, before any script runs
  await page.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'domcontentloaded' });
  const parts = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const body = q('.article-body').cloneNode(true);
    body.querySelectorAll('button, .sidenote-label').forEach((n) => n.remove());
    // each note leaves its number in the text, and its words for the end
    const notes = [];
    body.querySelectorAll('.sidenote-ref').forEach((ref, i) => {
      const note = body.querySelector('#' + ref.getAttribute('href').slice(1));
      notes.push(note ? note.innerHTML : '');
      if (note) note.remove();
      const sup = document.createElement('sup');
      sup.className = 'fn';
      sup.textContent = i + 1;
      ref.replaceWith(sup);
    });
    // headings lose their self-links, keeping their text
    body.querySelectorAll('.heading-link').forEach((a) => a.replaceWith(...a.childNodes));
    // each section's artwork on a page of its own, before the section: its
    // heading then starts the next page, with its paragraphs
    body.querySelectorAll(':scope > section > .gallery').forEach((g) => {
      const page = document.createElement('div');
      page.className = 'gallery-page';
      g.parentNode.parentNode.insertBefore(page, g.parentNode);
      page.appendChild(g);
    });
    // the Introduction's heading is not shown on the site, so not here either
    body.querySelectorAll('#intro > h2').forEach((h) => h.remove());
    const sections = Array.from(body.children);
    // the sections in the Overview's band, kept together as the lead-in
    let n = 0;
    while (n < sections.length && (sections[n].id === 'overview' || sections[n].classList.contains('in-band'))) n++;
    const html = (els) => els.map((e) => e.outerHTML).join('\n');
    const title = q('.article-title').cloneNode(true);
    title.querySelectorAll('.heading-link').forEach((a) => a.replaceWith(...a.childNodes));
    return {
      author: q('.article-author').innerHTML,
      title: title.innerHTML,
      titleText: q('.article-title').textContent.replace(/\s+/g, ' ').trim(),
      subtitle: q('.article-subtitle').innerHTML,
      // the Overview and the sections after it in the band (Context) together on one page
      bandPages: n ? [html(sections.slice(0, n))] : [],
      rest: html(sections.slice(n)),
      notes: notes,
    };
  });
  const doc = '<!doctype html><html class="serif-headings"><head><meta charset="utf-8"><base href="file://' + ROOT + '/">' +
    '<title>' + parts.titleText + '</title>' +
    '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">' +
    '<style>' + CSS + '</style></head><body>' +
    '<div class="title-page"><p class="author">' + parts.author + '</p><h1>' + parts.title + '</h1><p class="subtitle">' + parts.subtitle + '</p></div>' +
    parts.bandPages.map((h) => '<div class="band-page">' + h + '</div>').join('') +
    parts.rest.replace('<section', '<section class="article-start"') +
    (parts.notes.length ? '<section class="notes"><h2>Notes</h2><ol>' + parts.notes.map((n) => '<li>' + n + '</li>').join('') + '</ol></section>' : '') +
    '</body></html>';
  await page.setContent(doc, { waitUntil: 'load', timeout: 20000 }).catch(() => page.setContent(doc, { waitUntil: 'domcontentloaded' }));
  // the margins' type is not in the page itself, so load it by name
  await page.evaluate(() => Promise.all(['400 8pt "IBM Plex Sans"', '500 10pt "IBM Plex Sans"', '700 29pt "Inter"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready));
  await page.pdf({
    path: OUT,
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: true,
  });
  await browser.close();
  console.log('Wrote ' + path.relative(ROOT, OUT));
})().catch((e) => { console.error(e); process.exit(1); });
