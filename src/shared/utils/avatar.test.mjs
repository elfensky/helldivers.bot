import { describe, test, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { getAvatarUrl, DEFAULT_AVATAR } from '@/shared/utils/avatar.mjs';

const email = 'test@example.com';
const GRAVATAR =
    'https://www.gravatar.com/avatar/973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b?s=64';

describe('getAvatarUrl (privacy notice § 15.7)', () => {
    test('switch off (the default): the self-hosted picture, never a gravatar.com URL', async () => {
        for (const user of [
            { email, image: null },
            { email, image: null, gravatarOptIn: false },
        ]) {
            const url = await getAvatarUrl(user);
            expect(url).toBe(DEFAULT_AVATAR);
            expect(url).not.toContain('gravatar.com');
        }
    });

    test('switch on: the Gravatar URL for the email', async () => {
        expect(await getAvatarUrl({ email, image: null, gravatarOptIn: true })).toBe(
            GRAVATAR,
        );
    });

    test('a sign-in provider picture wins, with the switch on or off', async () => {
        const image = 'https://cdn.discordapp.com/avatars/1.png';
        expect(await getAvatarUrl({ email, image })).toBe(image);
        expect(await getAvatarUrl({ email, image, gravatarOptIn: true })).toBe(image);
    });

    test('switch on without an email: the self-hosted picture', async () => {
        expect(await getAvatarUrl({ email: null, gravatarOptIn: true })).toBe(
            DEFAULT_AVATAR,
        );
    });

    test('the default picture is a file in public/', () => {
        expect(DEFAULT_AVATAR).toMatch(/^\/images\//);
        expect(existsSync(path.join(process.cwd(), 'public', DEFAULT_AVATAR))).toBe(true);
    });
});
