import { z } from 'zod';
import { getWars, getWarVersion } from '@/db/queries/getWars.mjs';
import { publicGet, publicMethodNotAllowed } from '@/shared/utils/api/publicApi.mjs';
import { projectWar, warRecord } from './warProjection.mjs';

/** GET /api/h1/wars: the list of all wars, newest first. */
export const GET = publicGet({
    name: 'wars',
    parameters: z.strictObject({}),
    find: async () => {
        const version = await getWarVersion();
        return {
            version,
            changing: true,
            read: async () => {
                const wars = await getWars();
                // The newest war can lack a complete snapshot, or be newer than the version.
                const current = Math.max(version?.current ?? 0, wars[0]?.season ?? 0);
                return { data: wars.map((w) => projectWar(w, warRecord(w, current))) };
            },
        };
    },
});

export const POST = publicMethodNotAllowed;
export const PUT = publicMethodNotAllowed;
export const DELETE = publicMethodNotAllowed;
export const PATCH = publicMethodNotAllowed;
export const OPTIONS = publicMethodNotAllowed;
