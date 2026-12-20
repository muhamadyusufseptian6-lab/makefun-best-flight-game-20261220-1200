// Hand-in program: copies game/ and screenshots/ to the output directory and
// writes dossier.json with the kit's buildDossier, byte for byte as the gate
// rebuilds it. MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const src = join(root, part);
  const dst = join(out, part);
  if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, {
    recursive: true,
    filter: (path) => !path.split('/').some((seg) => seg.startsWith('.') && seg.length > 1),
  });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`TANKER SEVEN handed in: game + screenshots + dossier.json (${dossier.length} bytes) -> ${out}`);
