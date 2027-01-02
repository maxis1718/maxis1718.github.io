// node tools/build.mjs -> ../index.html (the published page, one self-contained file)
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: ['es2020', 'safari15'], legalComments: 'none', nodePaths: ['node_modules'] });
const html = readFileSync('src/index.html', 'utf8').replace('/*FONT*/', readFileSync('node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2').toString('base64')).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
writeFileSync('../index.html', html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
