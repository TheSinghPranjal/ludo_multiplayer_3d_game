// Builds the game into one self-contained index.html that runs offline in the app's WebView.
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const font = (f, w) => `@font-face{font-family:"${f[0]}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${readFileSync(new URL(`../node_modules/@fontsource/${f[1]}/files/${f[1]}-latin-${w}-normal.woff2`, import.meta.url)).toString('base64')}) format("woff2")}`;
const r = await build({ entryPoints: [new URL('../src/main.js', import.meta.url).pathname], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'none', logLevel: 'warning' });
const css = font(['Baloo 2', 'baloo-2'], 700) + font(['Nunito', 'nunito'], 600) + readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true }); writeFileSync(new URL('../dist/index.html', import.meta.url), html); console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
