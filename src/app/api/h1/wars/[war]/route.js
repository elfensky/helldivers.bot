import { z } from 'zod';
import { getWarDetails, getWars, getWarVersion } from '@/db/queries/getWars.mjs';
import { publicGet, publicMethodNotAllowed } from '@/shared/utils/api/publicApi.mjs';
import { projectWarDetails } from '../warProjection.mjs';

const NUMBER = 'Use the number of a war, such as 160.';

/** GET /api/h1/wars/{war}: all that is known about one war, without the time series. */
export const GET = publicGet({
    name: 'war',
    parameters: z.strictObject({
        war: z
            .string()
            .regex(/^[1-9]\d{0,5}$/, NUMBER)
            .transform(Number),
    }),
    find: async ({ war }) => {
        const version = await getWarVersion(war);
        if (!version) return null;
        return {
            version,
            // The worker writes the last data of a war after the next one starts.
            changing: war >= version.current - 1,
            read: async () => {
                const [[row], details] = await Promise.all([
                    getWars(war),
                    getWarDetails(war),
                ]);
                return row && { data: projectWarDetails(row, details, version.current) };
            },
        };
    },
});

export const POST = publicMethodNotAllowed;
export const PUT = publicMethodNotAllowed;
export const DELETE = publicMethodNotAllowed;
export const PATCH = publicMethodNotAllowed;
export const OPTIONS = publicMethodNotAllowed;
