// STARWARD SURVEY — the hand-in program (Node 22, standard library
// only). It copies this repository's game/ and screenshots/ beside this
// file into the output directory and writes /output/dossier.json with
// the vendored make.fun library, exactly as the bounty asks.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader, MAKEFUN_OUTPUT_DIR is unset and /output is used.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: the dossier text is capped at 160 KiB,
// at most 4 screenshots of 256 KiB each, game/ at most 993 entries and
// 48 MiB, and no path under game/ over 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first problem it meets; list every one
  // so a local run shows the whole story before submission.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of preflight(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A local pre-flight pass over the copied tree: the same limits the
// scorer checks, reported one line each. It reads only directory
// listings, file sizes and each screenshot's first 8 bytes.
function preflight(dir) {
  const found = [];
  const fmt = (n) => n.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (rel) => {
    let items;
    try {
      items = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      found.push(`game/${rel || ''} cannot be read`);
      return;
    }
    for (const e of items) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
        found.push(`game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(caps.game_path_max_bytes)})`);
      }
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) bytes += st.size;
      else found.push(`game/${path} is a symbolic link or special file (game/ holds plain files only)`);
    }
  };
  try {
    walk('');
  } catch {
    found.push('game/ is missing or not a directory');
  }
  if (entries > caps.game_max_files) found.push(`game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})`);
  if (bytes > caps.game_max_bytes) found.push(`game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
  const indexBytes = (() => {
    try { return lstatSync(join(gameDir, 'index.html')).size; } catch { return -1; }
  })();
  if (indexBytes === -1) found.push('game/index.html is missing');
  else if (indexBytes > 1048576) found.push(`game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);

  const shotsDir = join(dir, 'screenshots');
  let shots = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > caps.screenshots.max) found.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > caps.screenshots.max_bytes) found.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(caps.screenshots.max_bytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}
