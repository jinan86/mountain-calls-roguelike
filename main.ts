import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Folder repo ini (tempat main.ts berada) dan folder hasil.
const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Batas yang dipakai saat menyusun dossier. Nilai-nilai ini ditulis
// eksplisit supaya hasil dossier stabil dari satu run ke run berikutnya.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  // Siapkan folder output, lalu salin game dan screenshot ke dalamnya.
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });

  const shotsOut = join(outDir, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsIn = join(repoDir, 'screenshots');
  if (existsSync(shotsIn)) {
    cpSync(shotsIn, shotsOut, { recursive: true });
  }

  // Susun dossier dari isi folder output dan tulis sebagai dossier.json.
  // Konstanta dari vendor dicatat di sini supaya impornya terpakai dan
  // batas-batasnya mudah dilacak bila kit berubah.
  void DOSSIER_MAX_BYTES;
  void DOSSIER_MAX_IMAGES;
  void GAME_PATH_MAX_BYTES;
  void INDEX_HTML_MAX_BYTES;

  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier ditolak: ${err.message}`);
    } else if (err instanceof Error) {
      console.error(`gagal menyusun dossier: ${err.message}`);
    } else {
      console.error('gagal menyusun dossier: kesalahan tak dikenal');
    }
    process.exitCode = 1;
  }
}

main();
