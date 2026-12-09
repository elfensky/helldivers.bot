import { describe, test, expect } from 'vitest';
import db from '@/db/db';
import { purgeEndedSessions } from '@/update/sessionRetention.mjs';

const DAY = 86_400_000;
const NOW = Date.parse('2030-06-01T12:00:00Z');

/** Apply the `where` the purge sent to a set of rows, as Postgres would. */
function deletedBy(where, rows) {
    return rows.filter((r) => r.expiresAt < where.expiresAt.lt).map((r) => r.id);
}

describe('purgeEndedSessions (privacy notice § 15.3)', () => {
    test('deletes sessions that ended more than 90 days ago, keeps the rest', async () => {
        await purgeEndedSessions(NOW);

        expect(db.session.deleteMany).toHaveBeenCalledOnce();
        const { where } = vi.mocked(db.session.deleteMany).mock.calls[0][0];
        const rows = [
            { id: 'ended-91d', expiresAt: new Date(NOW - 91 * DAY) },
            { id: 'ended-89d', expiresAt: new Date(NOW - 89 * DAY) },
            { id: 'active', expiresAt: new Date(NOW + 7 * DAY) },
        ];
        expect(deletedBy(where, rows)).toEqual(['ended-91d']);
    });
});
