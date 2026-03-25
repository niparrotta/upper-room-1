#!/usr/bin/env node

import { execSync } from 'child_process';
import { mkdirSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'client', 'public', 'icon-512.png');
const outDir = path.join(root, 'ios-icons');

const sizes = [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024];

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

for (const size of sizes) {
  const out = path.join(outDir, `icon-${size}.png`);
  execSync(`convert "${src}" -resize ${size}x${size} "${out}"`);
  console.log(`Generated ${size}x${size} -> ios-icons/icon-${size}.png`);
}

console.log('All icons generated in ios-icons/');
