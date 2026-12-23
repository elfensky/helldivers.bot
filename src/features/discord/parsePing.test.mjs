import { describe, expect, test } from 'vitest';
import { parsePing } from '@/features/discord/parsePing.mjs';

const OWN = '111111111111111111';
const ROLE = '222222222222222222';

describe('parsePing', () => {
    test.each([
        ['none', null, null],
        ['me', 'user', OWN],
        [ROLE, 'role', ROLE],
    ])('reads "%s"', (choice, ping_type, ping_id) => {
        expect(parsePing(choice, OWN)).toEqual({ ping_type, ping_id });
    });

    test.each(['', '@Mods', '@everyone', 'user', `<@${ROLE}>`, `${ROLE} ${OWN}`, null])(
        'refuses "%s"',
        (choice) => {
            expect(parsePing(choice, OWN)).toEqual({ error: expect.any(String) });
        },
    );

    test('"me" needs a Discord sign-in', () => {
        expect(parsePing('me', null)).toEqual({
            error: expect.stringContaining('Sign in with Discord'),
        });
    });
});
