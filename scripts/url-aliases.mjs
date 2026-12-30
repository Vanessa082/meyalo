/**
 * Makes every website page answer with and without a trailing slash.
 *
 * Why: EAS Hosting serves /x from x.html and /x/ from x/index.html, and
 * nothing else (checked on meyalo.expo.app, 30 Dec 2026: /events was 404,
 * /events/ was 200; /privacy was 200, /privacy/ was 404). People and other
 * sites type either form. After `expo export`, this copies each page to the
 * other form. Each page keeps a single canonical URL in its <head>, so
 * search engines index one address, not two.
 *
 * Copies never overwrite an existing file. Asset paths in the HTML are
 * absolute (/_expo/...), so a copy works at any folder depth.
 *
 * Run: node scripts/url-aliases.mjs [dist]   (part of pnpm build:web)
 */
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Pages that must not get an alias: the home page, the 404 page, Expo
 *  internals, route placeholders like [id] and route groups like (tabs). */
function skipped(path) {
  if (path === 'index.html' || path === '+not-found.html') return true;
  return path
    .split('/')
    .some((part) => part.startsWith('_') || /[[\]()]/.test(part));
}

/**
 * @param {string[]} htmlFiles paths relative to the export folder
 * @returns {{ from: string, to: string }[]} copies to make
 */
export function aliasCopies(htmlFiles) {
  const files = htmlFiles.map((file) => file.replaceAll('\\', '/'));
  const existing = new Set(files);
  const copies = [];
  for (const from of files) {
    if (skipped(from) || !from.endsWith('.html')) continue;
    const to = from.endsWith('/index.html')
      ? `${from.slice(0, -'/index.html'.length)}.html`
      : `${from.slice(0, -'.html'.length)}/index.html`;
    if (!existing.has(to)) copies.push({ from, to });
  }
  return copies;
}

function htmlFilesIn(root, folder = '') {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return htmlFilesIn(root, path);
      return entry.name.endsWith('.html') ? [path] : [];
    },
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ?? 'dist';
  const copies = aliasCopies(htmlFilesIn(root));
  for (const { from, to } of copies) {
    mkdirSync(dirname(join(root, to)), { recursive: true });
    copyFileSync(join(root, from), join(root, to));
  }
  console.log(
    `url-aliases: ${copies.length} pages now answer with and without a trailing slash`,
  );
}
