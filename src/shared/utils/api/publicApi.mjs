import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCacheControl } from '@/config/policy.mjs';
import { computeEtag, notModified } from '@/shared/utils/api/etag.mjs';
import { checkRateLimit, rateLimitHeaders } from '@/shared/utils/api/rateLimit.mjs';
import { API_KEY_ERROR, validateApiKey } from '@/shared/utils/api/validateApiKey.mjs';
import { reportError } from '@/shared/utils/observability.mjs';
import { performanceTime } from '@/shared/utils/time.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { umamiTrackEvent } from '@/shared/utils/umami.mjs';

/**
 * The shared half of each keyed GET endpoint under `/api/h1`: key, rate limit, parameters,
 * ETag, cache time and the two response shapes. An endpoint adds its parameters and its data.
 */

const ERROR_STATUS = Object.freeze({
    invalid_parameter: 400,
    unauthorized: 401,
    forbidden: 403,
    not_found: 404,
    method_not_allowed: 405,
    rate_limited: 429,
    internal: 500,
    unavailable: 503,
});

/** The largest value of the time columns. */
export const MAX_INT4 = 2_147_483_647;

/**
 * A time parameter, as unix seconds in the range of the time columns. It keeps a fraction, so the
 * caller chooses how to round. Only UTC: the `+` of an offset is a space in a URL.
 */
export const timeParameter = z
    .union(
        [z.iso.date(), z.iso.datetime()],
        'Use a time in UTC, such as 2026-08-15 or 2026-08-15T12:00:00Z.',
    )
    .transform((time) => Math.min(MAX_INT4, Math.max(0, Date.parse(time) / 1000)));

export const warParameter = z
    .string()
    .regex(/^[1-9]\d{0,5}$/, 'Use the number of a war, such as 160.')
    .transform(Number);

/**
 * @param {keyof typeof ERROR_STATUS} code - Machine-readable reason.
 * @param {string} message - What the caller can do about it.
 * @param {{ parameter?: string | null, headers?: Record<string, string> }} [opts] -
 *   `parameter`: the parameter that is wrong.
 * @returns {NextResponse} `{ error: { code, message, parameter } }`
 */
export function publicError(code, message, { parameter = null, headers = {} } = {}) {
    return NextResponse.json(
        { error: { code, message, parameter } },
        {
            status: ERROR_STATUS[code],
            headers: { 'Cache-Control': 'no-store', ...headers },
        },
    );
}

const KEY_ERRORS = Object.freeze({
    [API_KEY_ERROR.DB_ERROR]: () =>
        publicError('unavailable', 'The database does not answer. Try again later.'),
    [API_KEY_ERROR.DISABLED]: () => publicError('forbidden', 'This API key is disabled.'),
});

/**
 * Path and query parameters as one object. A name that comes twice is an error: a caller
 * that sends `war=1&war=2` must not get the answer for one of them.
 *
 * @param {URLSearchParams} query - Query string.
 * @param {Record<string, string>} path - Path parameters.
 * @param {import('zod').ZodObject} schema - Strict schema of both.
 * @returns {{ data: any, error: null } | { data: null, error: { parameter: string | null, message: string } }}
 */
function readParameters(query, path, schema) {
    const names = [...Object.keys(path), ...query.keys()];
    const repeated = names.find((name, i) => names.indexOf(name) !== i);
    if (repeated)
        return {
            data: null,
            error: { parameter: repeated, message: 'Send this parameter once.' },
        };

    const parsed = schema.safeParse({ ...Object.fromEntries(query), ...path });
    if (parsed.success) return { data: parsed.data, error: null };
    const [issue] = parsed.error.issues;
    if (issue.code === 'unrecognized_keys')
        return {
            data: null,
            error: {
                parameter: issue.keys[0],
                message: 'This endpoint does not have this parameter.',
            },
        };
    return {
        data: null,
        error: { parameter: String(issue.path[0] ?? '') || null, message: issue.message },
    };
}

/**
 * @typedef {object} Answer
 * @property {unknown} version - Changes each time the data changes. Cheap to read, because a
 *   304 needs nothing else.
 * @property {boolean} changing - Whether the data can still change, so the cache time is short.
 * @property {() => Promise<object | undefined>} read - The response body; undefined gives a 404.
 */

/**
 * Build the GET handler of a keyed endpoint.
 *
 * @param {object} endpoint - What is different for each endpoint.
 * @param {string} endpoint.name - Name in the analytics and the error reports.
 * @param {import('zod').ZodObject} endpoint.parameters - Strict schema of the path and the query.
 * @param {(parameters: any) => Promise<Answer | null>} endpoint.find - null gives a 404.
 * @param {string} [endpoint.rateLimit] - Group in `config/policy.mjs`.
 * @returns {(request: Request, context?: { params?: Promise<Record<string, string>> }) => Promise<Response>}
 */
export function publicGet({ name, parameters, find, rateLimit = 'public_read' }) {
    return async function GET(request, context) {
        const start = performance.now();

        const { data: key, code } = await validateApiKey(request);
        if (!key)
            return (
                KEY_ERRORS[code ?? '']?.() ??
                publicError(
                    'unauthorized',
                    'Send your API key: "Authorization: Bearer <key>". Keys are free, on your profile page.',
                )
            );

        const limit = await checkRateLimit(rateLimit, key.keyId);
        const headers = { ...rateLimitHeaders(limit), Vary: 'Authorization' };
        if (!limit.ok)
            return publicError(
                'rate_limited',
                `Too many requests. Try again in ${limit.retryAfter} seconds.`,
                { headers },
            );

        const url = new URL(request.url);
        const { data: input, error: inputError } = readParameters(
            url.searchParams,
            (await context?.params) ?? {},
            parameters,
        );
        if (inputError)
            return publicError('invalid_parameter', inputError.message, {
                parameter: inputError.parameter,
                headers,
            });

        after(() => umamiTrackEvent(`API | ${name}`, url.pathname, `api-${name}`));

        const { data: answer, error } = await tryCatch(find(input));
        if (error) return failed(error, name, headers);
        if (!answer) return notFound(headers);

        const etag = computeEtag([
            process.env.NEXT_PUBLIC_APP_VERSION,
            url.pathname + url.search,
            answer.version,
        ]);
        const cacheControl = getCacheControl(
            answer.changing ? 'keyed-running' : 'keyed-closed',
        );
        // Not `===`: a proxy that compresses the body makes the ETag weak (`W/"…"`).
        if (request.headers.get('if-none-match')?.includes(etag))
            return notModified(etag, cacheControl, headers);

        const { data: body, error: readError } = await tryCatch(answer.read());
        if (readError) return failed(readError, name, headers);
        if (!body) return notFound(headers);

        return NextResponse.json(body, {
            headers: {
                ...headers,
                ETag: etag,
                'Cache-Control': cacheControl,
                'Server-Timing': `total;dur=${performanceTime(start).toFixed(1)}`,
            },
        });
    };
}

/**
 * @param {Record<string, string>} headers - Rate-limit headers.
 * @returns {NextResponse}
 */
const notFound = (headers) =>
    publicError('not_found', 'Nothing is stored for this request.', { headers });

/**
 * @param {Error} error - What went wrong.
 * @param {string} name - Endpoint name.
 * @param {Record<string, string>} headers - Rate-limit headers.
 * @returns {NextResponse}
 */
function failed(error, name, headers) {
    reportError(error, { route: `api-${name}` });
    return publicError('internal', 'Something went wrong. Try again later.', { headers });
}

/** @returns {NextResponse} */
export const publicMethodNotAllowed = () =>
    publicError('method_not_allowed', 'Use GET.', { headers: { Allow: 'GET, HEAD' } });
