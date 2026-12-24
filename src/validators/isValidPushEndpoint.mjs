import { z } from 'zod';

// The push services of the browsers. Source: https://github.com/pushpad/known-push-services
// without the test hosts of Mozilla. A browser with another push service cannot subscribe.
const HOSTS = new Set([
    'fcm.googleapis.com',
    'android.googleapis.com',
    'jmt17.google.com',
    'updates.push.services.mozilla.com',
]);
// The leading dot is part of the check: `evilpush.apple.com` is not Apple's.
const HOST_SUFFIXES = ['.push.apple.com', '.notify.windows.com'];

/**
 * The address of a push subscription. The server sends the notifications to it, so only the known
 * push services are allowed.
 */
export const isValidPushEndpoint = z
    .string()
    .max(2048)
    .refine(
        (value) => {
            const url = URL.parse(value);
            return (
                url !== null &&
                url.protocol === 'https:' &&
                url.port === '' &&
                (HOSTS.has(url.hostname) ||
                    HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix)))
            );
        },
        { message: 'endpoint must be the https address of a known push service' },
    );
