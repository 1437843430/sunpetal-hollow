// Sunpetal Hollow — make.fun hand-in program (Node 22, standard library only).
// The game itself is plain offline static files in game/ (index.html plus vanilla
// ES modules, no libraries, no network requests). This program stages that folder
// and screenshots/ into the grader's output directory and asks the vendored
// make.fun library to write dossier.json there — the summary the judge reads.
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play: node serve.ts, then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the entry, then let the library summarise it.
mkdirSync(outDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(rootDir, 'screenshots'))) {
  cpSync(join(rootDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Caps the scorer itself uses: text size shapes the dossier bytes, the rest
// refuse an entry the scorer would refuse (at most 4 screenshots, each at most
// 256 KiB; at most 993 entries / 48 MiB under game/; no game/ path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(reportAll(outDir, caps, err));
  process.exitCode = 1;
}

// --- refusal reporting: gather every reason, not just the first ---

function fmt(n: number): string { return n.toLocaleString('en-US'); }

function isDir(path: string): boolean {
  try { return lstatSync(path).isDirectory(); } catch { return false; }
}

function listDir(path: string, label: string, found: string[]) {
  try { return readdirSync(path, { withFileTypes: true }); } catch {
    found.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

// Walk a tree and return its files, directories and any over-long paths.
function walkTree(base: string, label: string, found: string[]) {
  const files: { rel: string; bytes: number }[] = [];
  const dirs: string[] = [];
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const e of listDir(rel === '' ? base : join(base, rel), rel === '' ? `${label}/` : `${label}/${rel}/`, found)) {
      const relPath = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(relPath) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: ${label}/${relPath} is a path of ${fmt(Buffer.byteLength(relPath))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      entries += 1;
      const full = join(base, relPath);
      const st = lstatSync(full);
      if (st.isDirectory()) { dirs.push(relPath); stack.push(relPath); }
      else if (st.isFile()) files.push({ rel: relPath, bytes: st.size });
      else found.push(`dossier: ${label}/${relPath} is a link or special file (${label}/ holds plain files only)`);
    }
  }
  return { files, dirs, entries };
}

function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it holds the static game, index.html at its root)');
  } else {
    const { files, dirs, entries } = walkTree(gameDir, 'game', found);
    if (entries > caps.game_max_files) {
      found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})`);
    }
    const total = files.reduce((s, f) => s + f.bytes, 0);
    if (total > caps.game_max_bytes) {
      const biggest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
        .map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`).join(', ');
      found.push(`dossier cap: game/ files total ${fmt(total)} bytes (max ${fmt(caps.game_max_bytes)}); largest: ${biggest}`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (dirs.includes('index.html')) found.push('dossier: game/index.html is a directory, not the page');
    else if (!index) found.push('dossier: game/index.html is missing (the page a browser opens, at game/ root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, first by name is the cover)');
  } else {
    const shots = listDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (statSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(statSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return found;
}

function reportAll(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try { found = collectRefusals(dir, caps); } catch { /* fall through to the library's own words */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
