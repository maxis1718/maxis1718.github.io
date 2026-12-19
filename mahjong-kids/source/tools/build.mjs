// Bundle src/main.js + src/style.css into one self-contained dist/index.html
import { build } from 'esbuild';
import { writeFileSync, readFileSync, mkdirSync } from 'fs';
const res = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: ['es2020', 'safari15'], legalComments: 'none' });
const js = res.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = readFileSync('src/style.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="小小麻將"><meta name="theme-color" content="#2f6b4f">
<title>小小麻將</title><style>${css}</style></head>
<body><div id="app"></div><script>${js}</script></body></html>
`;
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(1) + ' KB');
