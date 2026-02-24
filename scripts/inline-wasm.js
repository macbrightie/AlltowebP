const fs = require('fs');
const path = require('path');

const wasmFiles = [
  'webp_enc.wasm',
  'webp_dec.wasm',
  'squoosh_png_bg.wasm',
  'mozjpeg_enc.wasm',
  'mozjpeg_dec.wasm'
];

let wasmAssets = {};

wasmFiles.forEach(file => {
  const filePath = path.join(__dirname, '../wasm', file);
  if (fs.existsSync(filePath)) {
    const buffer = fs.readFileSync(filePath);
    wasmAssets[file.replace('.wasm', '')] = buffer.toString('base64');
  }
});

fs.writeFileSync(
  path.join(__dirname, '../wasm-assets.ts'),
  `export const WASM_ASSETS: { [key: string]: string } = ${JSON.stringify(wasmAssets, null, 2)};`
);
