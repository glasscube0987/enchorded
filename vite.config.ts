/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Julkaisukanava: `vite build --mode beta` tekee testiosoitteen buildin
 * (`/enchorded/beta/`). Beta saa oman tallennuksen nimiavaruuden
 * (`lib/nimiavaruus.ts`), oman välimuistin ja oman nimen kotiruudulle.
 */
function kanava(mode: string): 'prod' | 'beta' {
  return mode === 'beta' ? 'beta' : 'prod';
}

/**
 * Buildin commit. Git ensin eikä `GITHUB_SHA`: haaran ajossa tuotannon build
 * tehdään mainin tarkistuksesta, ja `GITHUB_SHA` kertoisi silloin haaran.
 */
function commit(): string {
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return (process.env.GITHUB_SHA ?? '').slice(0, 7);
  }
}

const VERSIO: string = JSON.parse(readFileSync('package.json', 'utf8')).version;

/**
 * Kirjoittaa service workeriin kanavan etuliitteen ja julkaisun tiedostot,
 * joiden avulla se siivoaa edellisten julkaisujen tiedostot välimuistista.
 * Betalle myös oma nimi manifestiin ja otsikkoon.
 */
function swTiedostot(mode: string): Plugin {
  const beta = kanava(mode) === 'beta';
  let tiedostot: string[] = [];
  let outDir = 'dist';
  return {
    name: 'sw-tiedostot',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    transformIndexHtml(html) {
      return beta ? html.replace('<title>Enchorded</title>', '<title>Enchorded beta</title>') : html;
    },
    generateBundle(_opts, bundle) {
      tiedostot = Object.keys(bundle)
        .filter((nimi) => nimi.startsWith('assets/'))
        .sort();
    },
    writeBundle() {
      const sw = join(outDir, 'sw.js');
      const sisalto = readFileSync(sw, 'utf8')
        .replace("'__ETULIITE__'", JSON.stringify(beta ? 'enchorded-beta' : 'enchorded'))
        .replace("'__VANHA_ETULIITE__'", JSON.stringify(beta ? 'sanoittaja-beta' : 'sanoittaja'))
        .replace('/*__TIEDOSTOT__*/ []', JSON.stringify(tiedostot.map((t) => `./${t}`)));
      writeFileSync(sw, sisalto);
      if (beta) {
        const polku = join(outDir, 'manifest.webmanifest');
        const manifesti = JSON.parse(readFileSync(polku, 'utf8'));
        manifesti.name = 'Enchorded beta';
        manifesti.short_name = 'Enchorded β';
        writeFileSync(polku, JSON.stringify(manifesti, null, 2) + '\n');
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), swTiedostot(mode)],
  base: './',
  define: {
    __KANAVA__: JSON.stringify(kanava(mode)),
    __VERSIO__: JSON.stringify(VERSIO),
    __COMMIT__: JSON.stringify(commit()),
    __BUILD_PVM__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
