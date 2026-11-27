/**
 * Copies the game's assets from pixijs/open-games (trash-panda-royale/public/assets) into
 * src/assets, and the fonts its HUD and menu use into src/fonts.
 *
 * The upstream GLBs are meshopt-compressed (EXT_meshopt_compression). @pixi/3d decodes them
 * with meshoptimizer's WebAssembly decoder, and WebAssembly isn't available everywhere the
 * app runs (iOS runs V8 jitless; Windows and Linux run JavaScriptCore). So they're decoded
 * here, once, and the app ships plain GLBs.
 *
 *   node scripts/sync-assets.mjs [path/to/open-games/trash-panda-royale]
 *
 * Without a path, it clones UPSTREAM_REF into node_modules/.cache.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder } from 'meshoptimizer';

/** The pixijs/open-games commit the sources in src/client, src/shared and src/server came from. */
export const UPSTREAM_REF = 'efc2e69346962689c39d757c4e4f9477bc7a0d1b';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function upstreamDir() {
  if (process.argv[2]) return path.resolve(process.argv[2]);
  const cache = path.join(root, 'node_modules/.cache/open-games');
  if (!fs.existsSync(path.join(cache, '.git'))) {
    fs.mkdirSync(cache, { recursive: true });
    execFileSync('git', ['init', '-q'], { cwd: cache });
    execFileSync('git', ['remote', 'add', 'origin', 'https://github.com/pixijs/open-games.git'], { cwd: cache });
    execFileSync('git', ['sparse-checkout', 'set', 'trash-panda-royale/public'], { cwd: cache });
  }
  execFileSync('git', ['fetch', '-q', '--depth', '1', 'origin', UPSTREAM_REF], { cwd: cache, stdio: 'inherit' });
  execFileSync('git', ['checkout', '-q', 'FETCH_HEAD'], { cwd: cache });
  return path.join(cache, 'trash-panda-royale');
}

const FONTS = {
  'BebasNeue-Regular.ttf': 'ofl/bebasneue/BebasNeue-Regular.ttf',
  'BarlowSemiCondensed-Medium.ttf': 'ofl/barlowsemicondensed/BarlowSemiCondensed-Medium.ttf',
  'BarlowSemiCondensed-SemiBold.ttf': 'ofl/barlowsemicondensed/BarlowSemiCondensed-SemiBold.ttf',
  'BarlowSemiCondensed-Bold.ttf': 'ofl/barlowsemicondensed/BarlowSemiCondensed-Bold.ttf',
};

async function fonts() {
  const dir = path.join(root, 'src/fonts');
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, from] of Object.entries(FONTS)) {
    const out = path.join(dir, file);
    if (fs.existsSync(out)) continue;
    const res = await fetch(`https://raw.githubusercontent.com/google/fonts/main/${from}`);
    if (!res.ok) throw new Error(`${from}: ${res.status}`);
    fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    console.log(`font ${file}`);
  }
}

const MESHOPT = 'EXT_meshopt_compression';
const pad4 = (n) => (n + 3) & ~3;

/**
 * A GLB with every EXT_meshopt_compression buffer view decoded into one plain BIN chunk.
 * Everything else (images by URI, KHR_mesh_quantization, accessors) is left as it is.
 */
function decodeMeshopt(glb) {
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  if (!json.extensionsUsed?.includes(MESHOPT)) return glb;
  const binStart = 20 + pad4(jsonLength);
  const bin = glb.subarray(binStart + 8, binStart + 8 + glb.readUInt32LE(binStart));

  // every view gets its own 4-byte-aligned slot in the new buffer
  const parts = [];
  let offset = 0;
  for (const view of json.bufferViews) {
    const ext = view.extensions?.[MESHOPT];
    let data;
    if (ext) {
      if (ext.buffer !== 0) throw new Error('compressed data outside the GLB chunk');
      const target = new Uint8Array(ext.count * ext.byteStride);
      const source = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength);
      MeshoptDecoder.decodeGltfBuffer(target, ext.count, ext.byteStride, source, ext.mode, ext.filter);
      data = target;
      delete view.extensions[MESHOPT];
      if (!Object.keys(view.extensions).length) delete view.extensions;
    } else {
      if (view.buffer !== 0) throw new Error('uncompressed view on the fallback buffer');
      data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    }
    view.buffer = 0;
    view.byteOffset = offset;
    view.byteLength = data.length;
    parts.push({ offset, data });
    offset = pad4(offset + data.length);
  }
  json.buffers = [{ byteLength: offset }];
  json.extensionsUsed = json.extensionsUsed.filter((e) => e !== MESHOPT);
  json.extensionsRequired = json.extensionsRequired?.filter((e) => e !== MESHOPT);
  if (!json.extensionsRequired?.length) delete json.extensionsRequired;

  const newBin = Buffer.alloc(offset);
  for (const { offset: at, data } of parts) newBin.set(data, at);
  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(pad4(jsonBytes.length) - jsonBytes.length, 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBytes.length + 8 + newBin.length, 8);
  const chunk = (type, body) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(body.length, 0);
    h.writeUInt32LE(type, 4);
    return [h, body];
  };
  return Buffer.concat([header, ...chunk(0x4e4f534a, jsonBytes), ...chunk(0x004e4942, newBin)]);
}

async function assets(upstream) {
  const from = path.join(upstream, 'public/assets');
  const to = path.join(root, 'src/assets');
  if (!fs.existsSync(from)) throw new Error(`no assets at ${from}`);
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });

  await MeshoptDecoder.ready;
  const models = path.join(to, 'models');
  let before = 0;
  let after = 0;
  for (const file of fs.readdirSync(models).filter((f) => f.endsWith('.glb'))) {
    const p = path.join(models, file);
    const glb = fs.readFileSync(p);
    before += glb.length;
    const out = decodeMeshopt(glb);
    fs.writeFileSync(p, out);
    after += out.length;
  }
  console.log(`models: ${(before / 1e6).toFixed(1)} MB meshopt → ${(after / 1e6).toFixed(1)} MB plain`);
}

await assets(upstreamDir());
await fonts();
