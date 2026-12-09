import db from '@/db/db';

/**
 * How long a session row (IP address, browser) stays after it ends: 90 days
 * to protect the account, then it goes (Andrei, 2026-12-04; privacy notice
 * § 15.3, #705). better-auth deletes a row only on sign-out or when an expired
 * session is used again, so this purge removes the rest.
 */
export const ENDED_SESSION_RETENTION_MS = 90 * 86_400_000;

/**
 * Delete sessions that ended (`expiresAt`) more than 90 days ago. Run by the
 * lease holder in the update route's hourly maintenance pass.
 * @param {number} [now] - Current time in ms.
 */
export function purgeEndedSessions(now = Date.now()) {
    return db.session.deleteMany({
        where: { expiresAt: { lt: new Date(now - ENDED_SESSION_RETENTION_MS) } },
    });
}
