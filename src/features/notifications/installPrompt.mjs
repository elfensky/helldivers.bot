import { getLocalStorage } from '@/shared/utils/storage.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

export const STORAGE_KEY = 'install-prompt';
const NEVER = 'never';
const LATER_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Keep the install offer of Chrome and Edge for the card. Runs before hydration, because the
 * browser sends the event once. It is on `window`, because the two bundles may not share a module.
 */
export function captureInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (event) => {
        // No install bar of the browser itself: the card asks.
        event.preventDefault();
        window.installPrompt = /** @type {BeforeInstallPromptEvent} */ (event);
    });
    window.addEventListener('appinstalled', () => {
        window.installPrompt = null;
        window.umami?.track('install-complete');
    });
}

/**
 * An iPhone or iPad that shows the site in a browser tab. Notifications do not work there, only
 * in the app on the Home Screen. An iPad says that it is a Mac, but a Mac has no touch screen.
 *
 * @returns {boolean}
 */
export function isIosTab() {
    const isIos =
        /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return isIos && !(/** @type {{ standalone?: boolean }} */ (navigator).standalone);
}

/** @returns {boolean} The visitor chose "later", less than 14 days ago, or "never". */
export function isSnoozed() {
    const until = getLocalStorage()?.getItem(STORAGE_KEY);
    return until === NEVER || Number(until) > Date.now();
}

/**
 * Store the choice of the visitor. Nothing is stored before a choice.
 *
 * @param {'later' | 'never'} choice - Button that the visitor pressed.
 */
export async function snooze(choice) {
    const until = choice === 'never' ? NEVER : String(Date.now() + LATER_MS);
    // A full store throws. The card then comes back at the next visit.
    await tryCatch((async () => getLocalStorage()?.setItem(STORAGE_KEY, until))());
}
