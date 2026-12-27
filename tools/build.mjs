// node tools/build.mjs  (needs: npm i three@0.180 esbuild, anywhere NODE_PATH points to)
// 1. bundles src/scene.js into js/scene.js   2. writes balcony/beach/gift from index.html (only their head and headline differ)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url), at = p => new URL('../' + p, import.meta.url);
await require('esbuild').build({ entryPoints: [at('src/scene.js').pathname], bundle: true, nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), format: 'esm', minify: true, legalComments: 'none', target: 'es2020', outfile: at('js/scene.js').pathname });

const box = vm.createContext({}); vm.runInContext(readFileSync(at('js/i18n.js'), 'utf8') + ';this.D=DICT', box);
const he = box.D.he, index = readFileSync(at('index.html'), 'utf8');
for (const lp of ['balcony', 'beach', 'gift']) {
  const title = he[`lp.${lp}.meta`], body = he[`lp.${lp}.body`].replace(/\n/g, ' ');
  const out = index
    .replace(/<title data-key="meta.title">.*?<\/title>/, `<title data-key="lp.${lp}.meta">${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${body}`)
    .replace(/(og:title" content=")[^"]*/, `$1${title}`).replace(/(og:description" content=")[^"]*/, `$1${body}`)
    .replace(/(rel="canonical" href=")[^"]*/, `$1https://swayil.co.il/${lp}.html`).replace(/(og:url" content=")[^"]*/, `$1https://swayil.co.il/${lp}.html`)
    .replace('<body>', `<body data-lp="${lp}">`)
    .replace(/data-i18n="hero\.l1">[^<]*/, `data-i18n="lp.${lp}.l1">${he[`lp.${lp}.l1`]}`).replace(/data-i18n="hero\.l2">[^<]*/, `data-i18n="lp.${lp}.l2">${he[`lp.${lp}.l2`]}`)
    .replace(/data-i18n="hero\.body">.*?<\/p>/, `data-i18n="lp.${lp}.body">${body}</p>`)
    .replace(/hero-([md])\.webp/g, lp === 'gift' ? 'hero-$1.webp' : `hero-${lp}-$1.webp`);
  writeFileSync(at(lp + '.html'), out);
}
