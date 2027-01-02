import { z } from 'zod';
import {
    getSnapshotsAround,
    getWarAt,
    getWars,
    getWarVersion,
} from '@/db/queries/getWars.mjs';
import {
    publicGet,
    publicMethodNotAllowed,
    timeParameter,
} from '@/shared/utils/api/publicApi.mjs';
import { projectMap } from './mapProjection.mjs';

/** GET /api/h1/map: the map now, or at any moment since the first war. */
export const GET = publicGet({
    name: 'map',
    parameters: z.strictObject({
        at: timeParameter
            .refine((at) => at <= Date.now() / 1000, 'Use a moment in the past.')
            .transform((at) => Math.max(0, Math.floor(at)))
            .optional(),
    }),
    find: async ({ at = null }) => {
        const war = await getWarAt(at);
        const version = war && (await getWarVersion(war));
        if (!version) return null;
        return {
            version,
            changing: war >= version.previous,
            read: async () => {
                const [row] = await getWars(war);
                if (!row) return undefined;
                const { before, after } = await getSnapshotsAround(row, at);
                return (
                    before && {
                        data: projectMap(row, { before, after }, at, version.current),
                    }
                );
            },
        };
    },
});

export const POST = publicMethodNotAllowed;
export const PUT = publicMethodNotAllowed;
export const DELETE = publicMethodNotAllowed;
export const PATCH = publicMethodNotAllowed;
export const OPTIONS = publicMethodNotAllowed;
