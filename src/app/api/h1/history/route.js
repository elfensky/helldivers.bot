import { z } from 'zod';
import { getHistory } from '@/db/queries/getHistory.mjs';
import { getWarAt, getWarVersion } from '@/db/queries/getWars.mjs';
import {
    MAX_INT4,
    publicGet,
    publicMethodNotAllowed,
    timeParameter,
    warParameter,
} from '@/shared/utils/api/publicApi.mjs';
import { projectHistory } from './historyProjection.mjs';

const SECONDS = { '1d': 86_400, '1h': 3_600, '15m': 900 };
const MAX_LIMIT = 6_000;
const LIMIT = `Use a number from 1 to ${MAX_LIMIT}.`;

/** GET /api/h1/history: the numbers of one war, a range or all wars, per day, hour or 15 minutes. */
export const GET = publicGet({
    name: 'history',
    rateLimit: 'history_read',
    parameters: z
        .strictObject({
            war: warParameter.optional(),
            from: timeParameter.optional(),
            to: timeParameter.optional(),
            interval: z
                .enum(['1d', '1h', '15m'], 'Use 1d, 1h or 15m.')
                .default('1d')
                .transform((name) => SECONDS[name]),
            limit: z.coerce
                .number(LIMIT)
                .int(LIMIT)
                .min(1, LIMIT)
                .max(MAX_LIMIT, LIMIT)
                .default(MAX_LIMIT),
            cursor: z
                .string()
                .regex(/^\d{1,10}-\d{1,6}$/, 'Use the nextCursor of the last answer.')
                .transform((cursor) => {
                    const [time, war] = cursor.split('-').map(Number);
                    return { time: Math.min(MAX_INT4, time), war };
                })
                .optional(),
        })
        .refine(({ from, to }) => from === undefined || to === undefined || from < to, {
            path: ['to'],
            message: 'Use a time after `from`.',
        }),
    find: async ({ war = null, from = 0, to, interval, limit, cursor = null }) => {
        // An entry is in the range if its own time is, so both limits move up to an interval.
        /** @param {number} time - Unix seconds. */
        const up = (time) =>
            Math.min(MAX_INT4, Math.max(0, Math.ceil(time / interval) * interval));
        const end = up(to ?? MAX_INT4);
        // The version of a past range does not change with the running war. War 0 does not exist,
        // so a range before the first war is a 404, as on the map.
        const last = war ?? (to === undefined ? null : ((await getWarAt(end - 1)) ?? 0));
        const version = await getWarVersion(war, last);
        if (!version) return null;
        return {
            version,
            changing: (last ?? version.current) >= version.previous,
            read: async () =>
                projectHistory(
                    await getHistory({
                        war,
                        interval,
                        from: up(from),
                        to: end,
                        after: cursor,
                        limit: limit + 1,
                    }),
                    limit,
                ),
        };
    },
});

export const POST = publicMethodNotAllowed;
export const PUT = publicMethodNotAllowed;
export const DELETE = publicMethodNotAllowed;
export const PATCH = publicMethodNotAllowed;
export const OPTIONS = publicMethodNotAllowed;
