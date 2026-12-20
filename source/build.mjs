// Bundles everything into one double-clickable file: ../index.html
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const r = await build({ entryPoints: [join(here, 'main.js')], bundle: true, minify: true, format: 'iife', write: false, logLevel: 'warning' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const out = join(here, '..', 'index.html');
writeFileSync(out, readFileSync(join(here, 'page.html'), 'utf8').replace('/*PICS*/', () => 'window.PICS=' + JSON.stringify(Object.fromEntries(readdirSync(join(here, 'pics')).map(f => [f.replace('.webp', ''), 'data:image/webp;base64,' + readFileSync(join(here, 'pics', f)).toString('base64')])))).replace('/*GAME*/', () => js));
console.log('Built', out, Math.round(js.length / 1024) + ' KB');
