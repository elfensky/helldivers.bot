import { describe, expect, test } from 'vitest';
import { parsePing } from '@/features/discord/parsePing.mjs';

const OWN = '111111111111111111';
const ID = '222222222222222222';

describe('parsePing', () => {
    test.each([
        ['none', '', null, null],
        ['none', ID, null, null],
        ['me', '', 'user', OWN],
        ['role', ID, 'role', ID],
        ['user', ID, 'user', ID],
        ['role', ` ${ID} `, 'role', ID],
        // A pasted mention tells its own type, so it wins over the choice.
        ['user', `<@&${ID}>`, 'role', ID],
        ['role', `<@${ID}>`, 'user', ID],
        ['role', `<@!${ID}>`, 'user', ID],
    ])('%s with "%s"', (choice, value, ping_type, ping_id) => {
        expect(parsePing(choice, value, OWN)).toEqual({ ping_type, ping_id });
    });

    test.each([
        ['role', '@Mods'],
        ['role', ''],
        ['role', '@everyone'],
        ['user', `<#${ID}>`],
        ['user', `${ID} <@&${ID}>`],
        ['everyone', ID],
        [null, null],
    ])('refuses %s with "%s"', (choice, value) => {
        expect(parsePing(choice, value, OWN)).toEqual({ error: expect.any(String) });
    });

    test('"me" needs a Discord sign-in', () => {
        expect(parsePing('me', '', null)).toEqual({ error: expect.any(String) });
    });
});
