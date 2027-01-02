// Makes the icons and the iOS start screens of the installed app from the logo: node scripts/app-icons.mjs
import path from 'node:path';
import sharp from 'sharp';
import { SPLASH_SCREENS, splashPath } from '../src/app/splashScreens.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
// The same color as the header, `theme_color` and `background_color`, so the app opens without a flash.
const BACKGROUND = '#1c1b1b';

const logo = await sharp(path.join(ROOT, '@references/originals/logo_square.png'))
    .trim()
    .toBuffer();

/**
 * @param {string} file
 * @param {number} width
 * @param {number} height
 * @param {number} logoHeight
 */
async function write(file, width, height, logoHeight) {
    const input = await sharp(logo)
        .resize({ height: Math.round(logoHeight) })
        .toBuffer();
    await sharp({ create: { width, height, channels: 3, background: BACKGROUND } })
        .composite([{ input }])
        .removeAlpha()
        .png({ compressionLevel: 9 })
        .toFile(path.join(ROOT, file));
}

// 58 % keeps the logo whole in a circle of two thirds. Chrome on Android cuts a home screen shortcut to that, and
// it is smaller than the safe zone of a maskable icon (80 %).
// Browsers and Cloudflare keep /favicons/ for a day: after a change, raise `?v=` in public/site.webmanifest.
await write('public/favicons/web-app-manifest-512x512.png', 512, 512, 512 * 0.58);
await write('public/favicons/web-app-manifest-192x192.png', 192, 192, 192 * 0.58);
await write('src/app/apple-icon.png', 180, 180, 180 * 0.68);

// The Android status bar uses only the transparency of the badge and paints it in one color. So the black
// outlines must be transparent, or the logo becomes a solid blob.
const { data, info } = await sharp(logo)
    .resize(96, 96, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
    const brightness = Math.max(data[i], data[i + 1], data[i + 2]);
    data[i + 3] = Math.round(
        data[i + 3] * Math.min(1, Math.max(0, (brightness - 60) / 80)),
    );
    data.fill(255, i, i + 3);
}
await sharp(data, { raw: info })
    .png({ compressionLevel: 9 })
    .toFile(path.join(ROOT, 'public/favicons/badge-96x96.png'));

for (const screen of SPLASH_SCREENS) {
    const [width, height, ratio] = screen;
    // 128 CSS pixels: the same size on a phone and on a tablet.
    await write(
        `public${splashPath(screen)}`,
        width * ratio,
        height * ratio,
        128 * ratio,
    );
}
