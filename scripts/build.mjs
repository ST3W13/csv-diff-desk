import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const src = new URL('../', import.meta.url);
const dist = new URL('../dist/', import.meta.url);
const allowed = /\.(?:html|css|mjs|js|json|png|svg|webmanifest)$/u;
const files = [];
async function collect(dir, prefix = '') {
  for (const item of await readdir(dir, {withFileTypes: true})) {
    if (item.name === 'package.json' || item.name.startsWith('.')) continue;
    if (item.isDirectory()) {
      if (item.name === 'icons') await collect(new URL(item.name + '/', dir), prefix + item.name + '/');
    } else if (item.isFile() && allowed.test(item.name)) {
      files.push([prefix + item.name, await readFile(new URL(item.name, dir))]);
    }
  }
}
await collect(src);
let raw = 0, gzip = 0;
for (const [, bytes] of files) { raw += bytes.length; gzip += gzipSync(bytes, {level: 9}).length; }
if (!files.some(([name]) => name === 'index.html') || raw > 100 * 1024 || gzip > 40 * 1024)
  throw new Error('Invalid runtime file list or runtime exceeds its size budget.');
await rm(dist, {recursive: true, force: true});
await mkdir(dist, {recursive: true});
for (const [file, bytes] of files) {
  const dst = new URL(file, dist);
  await mkdir(new URL('./', dst), {recursive: true});
  await writeFile(dst, bytes);
}
await writeFile(new URL('.nojekyll', dist), '');
console.log(`${files.length} runtime files: ${raw} B raw; ${gzip} B gzip (per-file theoretical sum, not live transfer).`);
