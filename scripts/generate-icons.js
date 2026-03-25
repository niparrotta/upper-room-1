#!/usr/bin/env node

/**
 * Generates all required iOS icon sizes from client/public/icon-512.png.
 * Requires Sharp: run `npm install sharp` before executing this script.
 * Output is written to ios-icons/ in the project root.
 *
 * Usage:
 *   npm install sharp
 *   node scripts/generate-icons.js
 */

import sharp from 'sharp';
import { mkdirSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'client', 'public', 'icon-512.png');
const outDir = path.join(root, 'ios-icons');

const sizes = [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024];

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

await Promise.all(
  sizes.map(async (size) => {
    const out = path.join(outDir, `icon-${size}.png`);
    await sharp(src).resize(size, size).toFile(out);
    console.log(`Generated ${size}x${size} -> ios-icons/icon-${size}.png`);
  })
);

console.log('All icons generated in ios-icons/');
