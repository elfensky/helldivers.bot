import { describe, test, expect } from 'vitest';
import { getAvatarUrls, getAvatarColor, getInitials } from '@/shared/utils/avatar.mjs';

const email = 'test@example.com';
const image = 'https://cdn.discordapp.com/avatars/1.png';
const GRAVATAR =
    'https://www.gravatar.com/avatar/973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b?s=64&d=404';

describe('getAvatarUrls (privacy notice § 15.7)', () => {
    test('switch off (the default): the provider picture or none, never a gravatar.com URL', async () => {
        for (const gravatarOptIn of [undefined, false]) {
            expect(await getAvatarUrls({ email, image, gravatarOptIn })).toEqual([image]);
            expect(await getAvatarUrls({ email, image: null, gravatarOptIn })).toEqual(
                [],
            );
        }
    });

    test('switch on: the Gravatar first, then the provider picture', async () => {
        expect(await getAvatarUrls({ email, image, gravatarOptIn: true })).toEqual([
            GRAVATAR,
            image,
        ]);
        expect(await getAvatarUrls({ email, image: null, gravatarOptIn: true })).toEqual([
            GRAVATAR,
        ]);
    });

    test('switch on without an email: only the provider picture', async () => {
        expect(await getAvatarUrls({ email: null, image, gravatarOptIn: true })).toEqual([
            image,
        ]);
    });
});

describe('getAvatarUrls with a stored picture address that is not https', () => {
    test.each([
        '/local?x=1',
        'relative',
        '//host.example/a.png',
        'javascript:void(0)',
        ' ',
    ])('%s is left out, so next/image never gets it', async (bad) => {
        expect(await getAvatarUrls({ email, image: bad })).toEqual([]);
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

describe('getAvatarColor', () => {
    const names = ['elfensky', 'Test User', 'Иван', 'a', 'b', 'c', null, undefined];

    test('gives a name the same colour each time, so server and browser agree', () => {
        for (const name of names) expect(getAvatarColor(name)).toBe(getAvatarColor(name));
    });

    test('gives different names different colours', () => {
        expect(new Set(names.slice(0, 6).map(getAvatarColor)).size).toBe(6);
    });
});
