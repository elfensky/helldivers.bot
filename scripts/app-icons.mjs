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

// 68 % keeps the logo inside the safe zone of a maskable icon.
await write('public/favicons/web-app-manifest-512x512.png', 512, 512, 512 * 0.68);
await write('public/favicons/web-app-manifest-192x192.png', 192, 192, 192 * 0.68);
await write('src/app/apple-icon.png', 180, 180, 180 * 0.68);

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
