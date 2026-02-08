import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const htmlFiles = fs
  .readdirSync(cwd)
  .filter((name) => name.endsWith('.html'))
  .sort((a, b) => a.localeCompare(b));

const errors = [];

const isExternal = (value) => /^(https?:|mailto:|tel:|data:|javascript:)/i.test(value);

const cleanRef = (value) => value.split('#')[0].split('?')[0];

const ensureMeta = (file, html) => {
  const required = ['<title>', 'meta name="description"', 'meta name="theme-color"'];
  required.forEach((needle) => {
    if (!html.includes(needle)) {
      errors.push(`${file}: missing ${needle}`);
    }
  });

  if (file !== '404.html' && !html.includes('rel="canonical"')) {
    errors.push(`${file}: missing canonical link`);
  }
};

const checkRefs = (file, html) => {
  const refs = [];
  const hrefRegex = /\b(?:href|src)=\"([^\"]+)\"/g;
  let match;
  while ((match = hrefRegex.exec(html))) {
    refs.push(match[1]);
  }

  refs.forEach((value) => {
    if (!value || value.startsWith('#') || isExternal(value)) return;

    const ref = cleanRef(value);
    if (!ref) return;

    const resolved = ref.startsWith('/') ? path.join(cwd, ref) : path.join(cwd, path.dirname(file), ref);
    if (!fs.existsSync(resolved)) {
      errors.push(`${file}: broken reference ${value}`);
    }
  });
};

htmlFiles.forEach((file) => {
  const html = fs.readFileSync(path.join(cwd, file), 'utf8');
  ensureMeta(file, html);
  checkRefs(file, html);
});

const sitemapPath = path.join(cwd, 'sitemap.xml');
if (!fs.existsSync(sitemapPath)) {
  errors.push('sitemap.xml: missing file');
} else {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  ['index.html', 'itineraries.html', 'contact.html'].forEach((page) => {
    const loc = page === 'index.html' ? 'https://dreamaitrip.com/' : `https://dreamaitrip.com/${page}`;
    if (!sitemap.includes(loc)) {
      errors.push(`sitemap.xml: missing ${loc}`);
    }
  });
}

if (errors.length) {
  console.error('Launch validation failed:\n');
  errors.forEach((entry) => console.error(`- ${entry}`));
  process.exit(1);
}

console.log(`Launch validation passed for ${htmlFiles.length} HTML files.`);
