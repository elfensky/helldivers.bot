import { describe, test, expect } from 'vitest';
import { getAvatarUrl, getInitials } from '@/shared/utils/avatar.mjs';

const email = 'test@example.com';
const image = 'https://cdn.discordapp.com/avatars/1.png';
const GRAVATAR =
    'https://www.gravatar.com/avatar/973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b?s=64&d=404';

describe('getAvatarUrl (privacy notice § 15.7)', () => {
    test('switch off (the default): the provider picture or none, never a gravatar.com URL', async () => {
        for (const gravatarOptIn of [undefined, false]) {
            expect(await getAvatarUrl({ email, image, gravatarOptIn })).toBe(image);
            expect(await getAvatarUrl({ email, image: null, gravatarOptIn })).toBeNull();
        }
    });

    test('switch on: the Gravatar URL, also when the sign-in provider gave a picture', async () => {
        expect(await getAvatarUrl({ email, image: null, gravatarOptIn: true })).toBe(
            GRAVATAR,
        );
        expect(await getAvatarUrl({ email, image, gravatarOptIn: true })).toBe(GRAVATAR);
    });

    test('switch on without an email: the provider picture or none', async () => {
        expect(await getAvatarUrl({ email: null, image, gravatarOptIn: true })).toBe(
            image,
        );
        expect(await getAvatarUrl({ email: null, gravatarOptIn: true })).toBeNull();
    });
});

describe('getInitials', () => {
    test.each([
        ['elfensky', 'E'],
        ['Test User', 'TU'],
        ['  john  ronald reuel ', 'JR'],
        ['[SES] Élan', 'SÉ'],
        ['Иван', 'И'],
        ['★ ★', '?'],
        ['', '?'],
        [null, '?'],
        [undefined, '?'],
    ])('%j → %s', (name, initials) => {
        expect(getInitials(name)).toBe(initials);
    });
});
