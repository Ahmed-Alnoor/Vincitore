// Bundles src/main.js (three.js included) into ONE self-contained index.html.
// Run: npm install && npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019', 'safari13'],
  write: false,
  legalComments: 'none',
  loader: { '.webp': 'dataurl' }, // floor plan images are embedded
});
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/template.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
writeFileSync('index.html', html);
console.log('index.html written:', (html.length / 1024).toFixed(0), 'KB');
