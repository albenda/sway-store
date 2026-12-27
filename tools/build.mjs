// node tools/build.mjs : writes balcony/beach/gift from index.html (only their head and headline differ)
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const at = p => new URL('../' + p, import.meta.url);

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
