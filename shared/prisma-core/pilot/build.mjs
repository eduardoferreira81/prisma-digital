import {readFile,writeFile,mkdir} from 'node:fs/promises';
const src = f=>readFile(new URL(f,import.meta.url),'utf8');
const [t,css,js]=await Promise.all([src('products/maker-demo/index.template.html'),src('theme/midnight-premium-tokens.css'),src('products/maker-demo/calculator.js')]);
const h=t.replace('/*__THEME_TOKENS__*/',css.trimEnd()).replace('/*__MAKER_CALCULATOR__*/',js.trimEnd());
if(h.includes('/*__')||/<script[^>]*src=|<link[^>]*href=|\b(?:fetch|localStorage|XMLHttpRequest)\b/.test(h))throw Error('Unexpected placeholder or runtime dependency');
await mkdir(new URL('dist/',import.meta.url),{recursive:true});
await writeFile(new URL('dist/Prisma-Market-vs-Online-Demo.html',import.meta.url),h);
