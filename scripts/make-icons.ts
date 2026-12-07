// Draws the logo and the link-preview image, and writes every icon size into public/.
// Run after changing the logo: npm run icons
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BG = '#0E1320';
const SURFACE = '#182033';
const BORDER = '#2A3550';
const COLORS = ['#E5484D', '#F76B15', '#FFD60A', '#30A46C', '#3E63DD', '#F1F3F5'];
/** The logo's 3×3 tiles, as colour indexes (same as the home screen). */
const LOGO = [0, 2, 4, 5, 1, 3, 3, 4, 0];

/** A 3×3 grid of tiles with a darker bottom edge, top-left at (x, y). */
function tiles(x: number, y: number, tile: number, gap: number, colors = LOGO): string {
  const r = tile * 0.22;
  const edge = Math.max(1, tile * 0.09);
  return colors
    .map((c, i) => {
      const tx = x + (i % 3) * (tile + gap);
      const ty = y + Math.floor(i / 3) * (tile + gap);
      return (
        `<rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="${r}" fill="#000" opacity=".28"/>` +
        `<rect x="${tx}" y="${ty}" width="${tile}" height="${tile - edge}" rx="${r}" fill="${COLORS[c]}"/>`
      );
    })
    .join('');
}

/** The logo on a square of `size`. `inset` is the share of the side left as margin around the tiles. */
function logoSvg(size: number, opts: { inset: number; rounded: boolean }): string {
  const area = size * (1 - 2 * opts.inset);
  const gap = area * 0.08;
  const tile = (area - 2 * gap) / 3;
  const start = size * opts.inset;
  const rx = opts.rounded ? size * 0.22 : 0;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" rx="${rx}" fill="${BG}"/>` +
    tiles(start, start, tile, gap) +
    `</svg>`
  );
}

/** 1200×630 picture shown when the link is shared. */
function ogSvg(): string {
  const W = 1200;
  const H = 630;
  // A 5×5 board on the right with the 3×3 centre framed.
  const board = [3, 0, 5, 1, 2, 4, 0, 2, 4, 3, 1, 5, 2, 3, 0, -1, 1, 3, 4, 5, 4, 2, 5, 0, 1];
  const bx = 690;
  const by = 95;
  const cell = 76;
  const gap = 10;
  const pad = 18;
  const boardSize = pad * 2 + cell * 5 + gap * 4;
  const boardTiles = board
    .map((c, i) => {
      const x = bx + pad + (i % 5) * (cell + gap);
      const y = by + pad + Math.floor(i / 5) * (cell + gap);
      if (c < 0) return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="14" fill="#0B0F19"/>`;
      return (
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="14" fill="#000" opacity=".28"/>` +
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell - 7}" rx="14" fill="${COLORS[c]}"/>`
      );
    })
    .join('');
  const fx = bx + pad + cell + gap - 7;
  const fSize = cell * 3 + gap * 2 + 14;
  const font = "font-family=\"'Segoe UI', Arial, Helvetica, sans-serif\"";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <rect x="${bx}" y="${by}" width="${boardSize}" height="${boardSize}" rx="32" fill="${SURFACE}" stroke="${BORDER}" stroke-width="2"/>
  ${boardTiles}
  <rect x="${fx}" y="${by + pad + cell + gap - 7}" width="${fSize}" height="${fSize}" rx="20" fill="none" stroke="#FFD60A" stroke-width="6"/>
  <rect x="80" y="110" width="132" height="132" rx="28" fill="${SURFACE}" stroke="${BORDER}" stroke-width="2"/>
  ${tiles(96, 126, 30, 6)}
  <text x="80" y="345" ${font} font-size="92" font-weight="800" fill="#F2F4F8" letter-spacing="2">TILE RUSH</text>
  <text x="82" y="410" ${font} font-size="36" font-weight="600" fill="#C9D1E3">Trượt ô · Khớp mẫu · Thắng nhanh</text>
  <text x="82" y="462" ${font} font-size="26" fill="#9AA6BF">Đối kháng realtime 2 người ngay trên điện thoại</text>
  <rect x="80" y="505" width="260" height="62" rx="16" fill="#FFD60A"/>
  <text x="210" y="546" ${font} font-size="28" font-weight="800" fill="${BG}" text-anchor="middle">Chơi miễn phí</text>
</svg>`;
}

/** An .ico file holding one PNG (supported by every current browser). */
function icoFromPng(png: Buffer, size: number): Buffer {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt8(0, 8); // no palette
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // image data offset
  return Buffer.concat([header, png]);
}

const png = (svg: string) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

await mkdir('public/icons', { recursive: true });

// Browser tab: rounded, tiles nearly edge to edge so they read at 16px.
const tabLogo = logoSvg(64, { inset: 0.12, rounded: true });
await writeFile('public/favicon.svg', tabLogo);
await writeFile('public/favicon.ico', icoFromPng(await png(logoSvg(32, { inset: 0.1, rounded: true })), 32));
await writeFile('public/icons/favicon-32.png', await png(logoSvg(32, { inset: 0.1, rounded: true })));

// iOS home screen: square, iOS rounds the corners itself.
await writeFile('public/icons/apple-touch-icon.png', await png(logoSvg(180, { inset: 0.18, rounded: false })));

// Android / installed app.
await writeFile('public/icons/icon-192.png', await png(logoSvg(192, { inset: 0.14, rounded: true })));
await writeFile('public/icons/icon-512.png', await png(logoSvg(512, { inset: 0.14, rounded: true })));
// Maskable: launchers crop to a circle or squircle, so keep the tiles inside the middle 60%.
await writeFile('public/icons/maskable-512.png', await png(logoSvg(512, { inset: 0.24, rounded: false })));

// Link preview.
await writeFile('public/og-image.png', await png(ogSvg()));

console.log('Icons and preview image written to public/.');
