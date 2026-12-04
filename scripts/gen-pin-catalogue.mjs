// Regenerates src/data/pinCatalogue.generated.ts and
// src/data/nightDefaults.generated.ts from an OsmAnd style.
//
//   node scripts/gen-pin-catalogue.mjs [path/to/default.render.xml]
//
// Defaults to ../Resources/default.render.xml (next to this repository).
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = resolve(process.argv[2] ?? resolve(root, '../Resources/default.render.xml'));
const output = resolve(root, 'src/data/pinCatalogue.generated.ts');
const nightOutput = resolve(root, 'src/data/nightDefaults.generated.ts');

const { window } = new JSDOM('');
globalThis.DOMParser = window.DOMParser;

const server = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { readPinCatalogue, catalogueSource } = await server.ssrLoadModule('/src/data/buildPinCatalogue.ts');
  const { readNightDefaults, nightDefaultsSource } = await server.ssrLoadModule('/src/data/buildNightDefaults.ts');
  const doc = new window.DOMParser().parseFromString(readFileSync(input, 'utf8'), 'application/xml');
  const entries = readPinCatalogue(doc);
  writeFileSync(output, catalogueSource(entries, basename(input)));
  const sections = new Map();
  for (const e of entries) sections.set(e.section, (sections.get(e.section) ?? 0) + 1);
  console.log(`${entries.length} pin types → ${output}`);
  for (const [s, n] of sections) console.log(`  ${String(n).padStart(4)}  ${s}`);
  const night = readNightDefaults(doc);
  writeFileSync(nightOutput, nightDefaultsSource(night, basename(input)));
  console.log(`${Object.keys(night.standard).length} + ${Object.keys(night.lowZoom).length} night colours → ${nightOutput}`);
} finally {
  await server.close();
}
