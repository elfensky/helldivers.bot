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
            running: true,
            read: async () => ({
                data: (await getWars()).map((war) =>
                    projectWar(war, warRecord(war, version?.current ?? 0)),
                ),
            }),
        };
    },
});

export const POST = publicMethodNotAllowed;
export const PUT = publicMethodNotAllowed;
export const DELETE = publicMethodNotAllowed;
export const PATCH = publicMethodNotAllowed;
export const OPTIONS = publicMethodNotAllowed;
