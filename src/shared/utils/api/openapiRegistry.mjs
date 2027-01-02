import { z } from 'zod';
import { SITE_URL } from '@/config/site.mjs';
import {
    extendZodWithOpenApi,
    OpenAPIRegistry,
    OpenApiGeneratorV3,
} from '@asteasolutions/zod-to-openapi';

// Extend Zod with OpenAPI capabilities
extendZodWithOpenApi(z);

// Create registry
const registry = new OpenAPIRegistry();

// This spec documents the PUBLIC API surface only: the keyed GET endpoints under
// `/api/h1` and `/api/h1/rebroadcast` (the stable HD1-API drop-in), plus the old
// `/api/v1/h1/*` endpoints and `/api/h1/campaign`, which go away when their
// replacements are complete (docs/superpowers/specs/2027-01-01-api-redesign-design.md). Internal plumbing (`/api/h1/live`,
// `/api/h1/update`, `/api/notifications/*`, auth/analytics proxies) is
// intentionally NOT registered — it has no public contract and can change
// without notice.

// Common schemas
const ErrorResponseSchema = z
    .object({
        time: z
            .number()
            .openapi({ description: 'Time taken to process the request (ms)' }),
        code: z.number().openapi({ description: 'HTTP status code' }),
        message: z.string().openapi({ description: 'Human-readable status message' }),
        error: z.any().openapi({ description: 'Error details or null' }),
    })
    .openapi('ErrorResponse');

const SuccessResponseSchema = z
    .object({
        time: z
            .number()
            .openapi({ description: 'Time taken to process the request (ms)' }),
        code: z.number().openapi({ description: 'HTTP status code' }),
        message: z.string().openapi({ description: 'Human-readable status message' }),
        data: z.any().openapi({ description: 'Response data' }),
    })
    .openapi('SuccessResponse');

// Register common schemas
registry.register('ErrorResponse', ErrorResponseSchema);
registry.register('SuccessResponse', SuccessResponseSchema);

// ---- Helpers (keep the per-endpoint definitions DRY) ----

/** The `{ time, code, message, data }` envelope wrapping a typed `data` shape. */
function envelope(dataSchema) {
    return z.object({
        time: z
            .number()
            .openapi({ description: 'Time taken to process the request (ms)' }),
        code: z.number().openapi({ description: 'HTTP status code' }),
        message: z.string().openapi({ description: 'Human-readable status message' }),
        data: dataSchema,
    });
}

const jsonError = (description) => ({
    description,
    content: { 'application/json': { schema: ErrorResponseSchema } },
});
const jsonOk = (description, schema) => ({
    description,
    content: { 'application/json': { schema } },
});

/** Error responses shared by every key-gated `/v1` read. */
const v1ErrorResponses = (notFound = true) => ({
    400: jsonError('Invalid query parameter or cursor.'),
    401: jsonError('Unauthorized. API key missing, malformed, disabled, or not found.'),
    ...(notFound ? { 404: jsonError('Season not found.') } : {}),
    429: jsonError(
        'Rate limit exceeded. Inspect the `RateLimit-Limit/Remaining/Reset` and `Retry-After` headers.',
    ),
    500: jsonError('Internal server error.'),
});

const factionSlug = z
    .enum(['bugs', 'cyborgs', 'illuminate'])
    .openapi({ description: 'Faction slug.' });

// Reusable query params (descriptions mirror the route Zod schemas).
const seasonParam = z.string().optional().openapi({
    description: "Season number, or 'current' (the default).",
    example: 'current',
});
const enemyParam = factionSlug.optional().openapi({
    description: 'Restrict the response to a single faction.',
});
const limitParam = z.coerce.number().int().min(1).max(500).optional().openapi({
    description:
        'Page size, 1–500 (default 100). Paginated responses only. `mode=latest` is unpaginated — it returns one item per faction (at most three) and echoes this value back as `page.limit` without applying it.',
    example: 100,
});
const cursorParam = z.string().optional().openapi({
    description:
        'Opaque keyset cursor returned as `page.nextCursor` of a prior page (history). Ignored by `mode=latest`, which is unpaginated.',
});
const orderParam = z.enum(['asc', 'desc']).optional().openapi({
    description: 'Bucket order (default `desc`) (history). Ignored by `mode=latest`.',
});
const fromParam = z.string().optional().openapi({
    description: 'ISO datetime lower bound (history).',
    example: '2026-01-01T00:00:00Z',
});
const toParam = z.string().optional().openapi({
    description: 'ISO datetime upper bound (history).',
    example: '2026-02-01T00:00:00Z',
});
const pageSchema = z.object({
    limit: z.number().openapi({
        description:
            'Echo of the requested page size. In paginated modes `items.length <= limit`; `mode=latest` is unpaginated and always returns every matching faction.',
    }),
    nextCursor: z
        .string()
        .nullable()
        .openapi({ description: 'Cursor for the next page, or null.' }),
});

const bearerKey = registry.registerComponent('securitySchemes', 'apiKey', {
    type: 'http',
    scheme: 'bearer',
    description: 'Your API key, from your profile page.',
});

// ---- Keyed GET endpoints under /api/h1 (answers from publicApi.mjs) ----

const PublicErrorSchema = z
    .object({
        error: z.object({
            code: z
                .enum([
                    'invalid_parameter',
                    'unauthorized',
                    'forbidden',
                    'not_found',
                    'method_not_allowed',
                    'rate_limited',
                    'internal',
                    'unavailable',
                ])
                .openapi({ description: 'The reason, for a program.' }),
            message: z
                .string()
                .openapi({ description: 'The reason, for a person. It can change.' }),
            parameter: z
                .string()
                .nullable()
                .openapi({ description: 'The parameter that is wrong.' }),
        }),
    })
    .openapi('PublicError');

const publicErrorOf = (description) => ({
    description,
    content: { 'application/json': { schema: PublicErrorSchema } },
});

/** The answers that each keyed GET endpoint can give besides its data. */
const publicErrors = {
    304: { description: 'Not modified: `If-None-Match` has the current `ETag`.' },
    400: publicErrorOf('A parameter is wrong, unknown or sent twice.'),
    401: publicErrorOf('The API key is absent or unknown.'),
    403: publicErrorOf('The API key is disabled.'),
    429: publicErrorOf('Too many requests. `Retry-After` has the seconds to wait.'),
    500: publicErrorOf('Internal error.'),
    503: publicErrorOf('The database does not answer.'),
};

const timeField = (description) =>
    z.string().openapi({ description, example: '2026-07-21T23:00:47Z' });
const sectorField = z.number().openapi({
    description: '1 to 10. 11 is the homeworld of the faction, 0 is Super Earth.',
});

const warShape = {
    war: z.number().openapi({ description: 'War number.', example: 160 }),
    status: z.enum(['running', 'won', 'lost']),
    startedAt: timeField('First stored moment of the war.'),
    endedAt: timeField('End of the war; null while it runs.').nullable(),
    durationSeconds: z
        .number()
        .nullable()
        .openapi({ description: 'Null while it runs.' }),
    decidedBy: factionSlug.nullable().openapi({
        description:
            'Won war: the faction that was defeated last. Lost war: the faction that took Super Earth. Null if not known.',
    }),
    counts: z
        .object({
            defendsWon: z.number(),
            defendsLost: z.number(),
            attacksWon: z.number(),
            attacksLost: z.number(),
        })
        .openapi({ description: 'Battles that are over.' }),
    snapshotSeconds: z.number().nullable().openapi({
        description:
            'Typical time between two stored moments: 900 from war 158 on, about 86400 before war 157, which has both. Null with only one moment.',
    }),
    hasStatistics: z.boolean().openapi({
        description:
            'Whether players, kills and missions are stored (from 2026-05-13 on).',
    }),
};

export const WarSchema = z.object(warShape).openapi('War');

const statisticField = z.number().nullable();
const statisticShape = {
    players: statisticField.openapi({ description: 'Players at that moment.' }),
    missions: statisticField,
    missionsWon: statisticField,
    kills: statisticField,
    deaths: statisticField,
    accidentals: statisticField.openapi({
        description:
            'Deaths by friendly fire. In war 159, the official number for the Illuminate is wrong.',
    }),
    shots: statisticField,
    hits: statisticField,
};
const WarFactionSchema = z
    .object({
        faction: factionSlug,
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: 'hidden: the faction is not in the war yet.',
        }),
        joinedAt: timeField('First moment in the war; null while hidden.').nullable(),
        points: z.number().openapi({ description: 'Campaign points of the Helldivers.' }),
        pointsMax: z
            .number()
            .nullable()
            .openapi({ description: 'Points for all ten sectors.' }),
        sectorsHeld: z.number().nullable().openapi({
            description: 'Sectors that the Helldivers hold; null while hidden.',
        }),
        front: z
            .object({ sector: sectorField, percent: z.number() })
            .nullable()
            .openapi({ description: 'The contested sector; null if not active.' }),
        ...statisticShape,
    })
    .openapi('WarFaction');

const WarEventSchema = z
    .object({
        id: z.string().openapi({ example: 'defend-5081' }),
        type: z.enum(['defend', 'attack']),
        faction: factionSlug,
        sector: sectorField,
        sectorName: z.string(),
        status: z.enum(['active', 'won', 'lost']),
        startedAt: timeField('Start of the battle.'),
        endsAt: timeField('End of the battle, or its deadline while it is active.'),
        points: z.number(),
        pointsMax: z.number(),
        playersAtStart: z.number().nullable(),
        progress: z
            .array(z.object({ time: timeField('Moment.'), points: z.number() }))
            .nullable()
            .openapi({
                description:
                    'Points each 15 minutes. Null for a battle from before the recording.',
            }),
    })
    .openapi('WarEvent');

const WarTimelineEntrySchema = z
    .object({
        time: timeField('When it happened.'),
        type: z.enum([
            'war_started',
            'war_won',
            'war_lost',
            'faction_joined',
            'faction_defeated',
            'event_started',
            'event_won',
            'event_lost',
            'sector_captured',
            'sector_lost',
        ]),
        faction: factionSlug.optional(),
        sector: sectorField.optional(),
        accuracySeconds: z.number().optional().openapi({
            description:
                'Sector and faction entries: the change was at most this many seconds before `time`.',
        }),
        eventId: z.string().nullable().optional().openapi({
            description: 'The battle that is the cause; null if there is none.',
        }),
    })
    .openapi('WarTimelineEntry');

export const WarDetailsSchema = z
    .object({
        ...warShape,
        factions: z
            .array(WarFactionSchema)
            .openapi({ description: 'Last state of each faction in this war.' }),
        events: z
            .array(WarEventSchema)
            .openapi({ description: 'All battles, oldest first.' }),
        timeline: z
            .array(WarTimelineEntrySchema)
            .openapi({ description: 'All that happened, oldest first.' }),
    })
    .openapi('WarDetails');

registry.registerPath({
    method: 'get',
    path: '/api/h1/wars',
    security: [{ [bearerKey.name]: [] }],
    summary: 'The list of all wars',
    description:
        'All wars since 2015, newest first: dates, result and battle counts. 120 requests per minute for each key.',
    responses: {
        200: jsonOk('The wars.', z.object({ data: z.array(WarSchema) })),
        ...publicErrors,
    },
});

registry.registerPath({
    method: 'get',
    path: '/api/h1/wars/{war}',
    security: [{ [bearerKey.name]: [] }],
    summary: 'All that is known about one war',
    description:
        'The result, the last state of each faction, each battle, and a timeline of battles, sectors and factions. Wars 1 to 156 have one stored moment per day, so a sector that changed twice on one day can be absent from their timeline. 120 requests per minute for each key.',
    request: {
        params: z.object({
            war: z.coerce
                .number()
                .int()
                .min(1)
                .max(999_999)
                .openapi({ description: 'War number.', example: 160 }),
        }),
    },
    responses: {
        200: jsonOk('The war.', z.object({ data: WarDetailsSchema })),
        ...publicErrors,
        404: publicErrorOf('This war is not stored.'),
    },
});

const mapSectorStatus = z.enum(['captured', 'in_progress', 'lost', 'absent']).openapi({
    description:
        'captured: the Helldivers hold it. absent: the faction is not in the war yet.',
});
const activeEventId = z
    .string()
    .nullable()
    .openapi({ description: 'The battle that runs here; null if there is none.' });
const WarFrontSchema = z
    .object({
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: 'hidden: the faction is not in the war yet.',
        }),
        sectorsHeld: z.number().nullable().openapi({
            description:
                'Sectors that the Helldivers hold; null while hidden. 0 while this faction attacks Super Earth.',
        }),
        sectors: z
            .array(
                z.object({
                    sector: sectorField,
                    name: z.string(),
                    capital: z.string(),
                    status: mapSectorStatus,
                    percent: z.number().nullable().openapi({
                        description:
                            'Null for a past attack on the homeworld: `progress` in `/api/h1/wars/{war}` can have its points.',
                    }),
                    eventId: activeEventId,
                }),
            )
            .openapi({ description: 'Sectors 1 to 10, then the homeworld (11).' }),
    })
    .openapi('WarFront');

export const WarMapSchema = z
    .object({
        war: z.number().openapi({ description: 'War number.', example: 160 }),
        at: timeField('The moment that the map shows.'),
        basedOn: z
            .object({
                before: timeField('Stored moment at or before `at`.'),
                after: timeField(
                    'Stored moment after `at`; null if there is none.',
                ).nullable(),
            })
            .openapi({
                description:
                    'The map between two stored moments is calculated. The closer they are, the better it is.',
            }),
        fronts: z.object({
            bugs: WarFrontSchema,
            cyborgs: WarFrontSchema,
            illuminate: WarFrontSchema,
        }),
        superEarth: z.object({
            status: z
                .enum(['captured', 'lost'])
                .openapi({ description: 'lost: Super Earth fell, and so the war.' }),
            eventId: activeEventId,
        }),
    })
    .openapi('WarMap');

registry.registerPath({
    method: 'get',
    path: '/api/h1/map',
    security: [{ [bearerKey.name]: [] }],
    summary: 'The map now, or at any past moment',
    description:
        'Each sector of each faction, and the battles that run. The moment alone says which war it is. Between two wars, it is the end of the earlier one. 120 requests per minute for each key.',
    request: {
        query: z.object({
            at: z.string().optional().openapi({
                description:
                    'A past moment in UTC: a date (its start) or a time. Without it, the last stored moment.',
                example: '2026-08-15T12:00:00Z',
            }),
        }),
    },
    responses: {
        200: jsonOk('The map.', z.object({ data: WarMapSchema })),
        ...publicErrors,
        404: publicErrorOf('The moment is before the first war.'),
    },
});

const HistoryFactionSchema = z
    .object({
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: 'hidden: the faction is not in the war yet.',
        }),
        points: z.number().openapi({ description: 'Campaign points of the Helldivers.' }),
        pointsTaken: z
            .number()
            .openapi({ description: 'The `points_taken` of the official API.' }),
        ...statisticShape,
    })
    .openapi('HistoryFaction');

export const HistoryEntrySchema = z
    .object({
        time: timeField('Start of the interval. The entry holds its last stored state.'),
        war: z.number().openapi({ description: 'War number.', example: 160 }),
        factions: z.object({
            bugs: HistoryFactionSchema,
            cyborgs: HistoryFactionSchema,
            illuminate: HistoryFactionSchema,
        }),
    })
    .openapi('HistoryEntry');

registry.registerPath({
    method: 'get',
    path: '/api/h1/history',
    security: [{ [bearerKey.name]: [] }],
    summary: 'The numbers of the wars over time',
    description:
        'Per day, hour or 15 minutes, oldest first, for one war, a range or all wars. Two wars that share an interval have one entry each. An interval without stored data has no entry. Kills, missions and the other counters grow from the start of a war, and `players` is the number at that moment. All of them are null before 2026-05-13. 30 requests per minute for each key.',
    request: {
        query: z.object({
            war: z.string().optional().openapi({
                description: 'War number. Without it, all wars.',
                example: '160',
            }),
            from: z.string().optional().openapi({
                description:
                    'First moment in UTC: a date or a time. An entry is in the range if its `time` is.',
                example: '2026-08-01',
            }),
            to: z.string().optional().openapi({
                description: 'End of the range in UTC. Not included.',
                example: '2026-09-01',
            }),
            interval: z.enum(['1d', '1h', '15m']).optional().openapi({
                description:
                    'Default: 1d. Wars 1 to 156 have one stored moment per day, also with a shorter interval.',
            }),
            limit: z.string().optional().openapi({
                description:
                    'Most entries in the answer: 1 to 6000, which is the default.',
                example: '1000',
            }),
            cursor: z.string().optional().openapi({
                description:
                    '`nextCursor` of the last answer. Keep the other parameters the same.',
            }),
        }),
    },
    responses: {
        200: jsonOk(
            'The entries, oldest first.',
            z.object({
                data: z.array(HistoryEntrySchema),
                nextCursor: z.string().nullable().openapi({
                    description:
                        'Send it as `cursor` for the next page; null on the last.',
                    example: '1785542400-160',
                }),
            }),
        ),
        ...publicErrors,
        404: publicErrorOf(
            'This war is not stored. Without `war`: the range is before the first war.',
        ),
    },
});

// /api/h1/campaign - GET (deprecated)
registry.registerPath({
    method: 'get',
    path: '/api/h1/campaign',
    deprecated: true,
    security: [],
    summary: 'Get campaign data for a specific season or the latest. (Deprecated)',
    description:
        '**Deprecated** — use `GET /api/h1/wars/{war}` (one war) or `GET /api/h1/history` (the numbers over time). Returns campaign data for a given season if the `season` query parameter is provided and valid. If no season is provided, returns the latest campaign data. If data is not found locally, attempts to fetch and update from a remote source.',
    request: {
        query: z.object({
            season: z.string().optional().openapi({
                description: 'The season number to fetch campaign data for.',
                example: '1',
            }),
        }),
    },
    responses: {
        200: jsonOk('Campaign data found and returned successfully.', envelope(z.any())),
        400: jsonError('Invalid season parameter.'),
        404: jsonError('Campaign data not found.'),
        500: jsonError('Internal server error.'),
    },
});

// /api/h1/rebroadcast - POST
const RebroadcastFormDataSchema = z
    .object({
        action: z
            .enum([
                'get_campaign_status',
                'get_snapshots',
                'get_available_entitlements',
                'get_leaderboards',
                'get_usernames',
            ])
            .openapi({
                description:
                    'The HD1-API action to perform. `get_campaign_status` and `get_snapshots` are implemented; `get_available_entitlements`, `get_leaderboards`, and `get_usernames` are recognised but **not implemented** (return 501) — Demand-Driven Compatibility, implemented on first real consumer.',
            }),
        season: z
            .number()
            .int()
            .positive()
            .optional()
            .openapi({ description: 'Required if action is get_snapshots.', minimum: 1 }),
    })
    .openapi('RebroadcastFormData');

registry.registerPath({
    method: 'post',
    path: '/api/h1/rebroadcast',
    summary: 'A copy of the official HD1 API, for programs that were made for it',
    description:
        'The answer of the official API is in the `data` field. The four event counters of `statistics`, `max_event_id` and the `season` of each faction are absent. Needs an API key. 60 requests per minute for each key.',
    request: {
        body: {
            required: true,
            content: {
                'multipart/form-data': { schema: RebroadcastFormDataSchema },
                'application/x-www-form-urlencoded': {
                    schema: RebroadcastFormDataSchema,
                },
            },
        },
    },
    responses: {
        200: jsonOk('Success', envelope(z.any())),
        400: jsonError('Invalid request (content type, action, or arguments).'),
        401: jsonError('Unauthorized. API key missing, malformed, or not found.'),
        403: jsonError(
            'Forbidden. API key found, but it is disabled or its owner is banned.',
        ),
        404: jsonError('Not found.'),
        405: jsonError('Method not allowed.'),
        429: jsonError(
            'Rate limit exceeded (`rebroadcast` group). See `RateLimit-*` and `Retry-After` headers.',
        ),
        501: jsonError(
            'Action recognised but not implemented (`get_available_entitlements`, `get_leaderboards`, `get_usernames`).',
        ),
    },
});

// /api/v1/h1/status - GET
const StatusItemSchema = z
    .object({
        enemy: factionSlug,
        enemyId: z
            .number()
            .openapi({ description: 'Faction id (0 bugs, 1 cyborgs, 2 illuminate).' }),
        points: z.number(),
        pointsMax: z.number(),
        percent: z.number().openapi({ description: 'Campaign progress, 0–100.' }),
        players: z.number(),
        updatedAt: z.string().openapi({ description: 'ISO timestamp of the bucket.' }),
        bucket: z
            .number()
            .optional()
            .openapi({ description: 'Bucket start (history only).' }),
    })
    .openapi('StatusItem');

registry.registerPath({
    method: 'get',
    path: '/api/v1/h1/status',
    summary: 'Campaign status — latest snapshot or paginated history',
    description:
        'Key-gated. `mode=latest` (default) returns the current per-faction campaign progress; `mode=history` returns a cursor-paginated timeseries. Cache-Control is tiered (`latest`/`current-season`/`closed-season`); history reads also carry an `ETag` and honour `If-None-Match` (304). Rate-limited per IP (`public_read` for latest, `history_read` for history).',
    request: {
        query: z.object({
            season: seasonParam,
            enemy: enemyParam,
            mode: z.enum(['latest', 'history']).optional().openapi({
                description: 'latest (default) or history.',
            }),
            from: fromParam,
            to: toParam,
            limit: limitParam,
            cursor: cursorParam,
            order: orderParam,
        }),
    },
    responses: {
        200: jsonOk(
            'Campaign status. Carries RateLimit-* and tiered Cache-Control headers; history also carries an ETag.',
            envelope(
                z.object({
                    season: z.number(),
                    mode: z.enum(['latest', 'history']),
                    bucket: z.number().optional(),
                    items: z.array(StatusItemSchema),
                    page: pageSchema,
                }),
            ),
        ),
        304: {
            description:
                'Not Modified (history reads, when If-None-Match matches the ETag).',
        },
        ...v1ErrorResponses(),
    },
});

// /api/v1/h1/stats - GET
const StatsItemSchema = z
    .object({
        bucket: z.number(),
        enemy: factionSlug,
        enemyId: z.number(),
        season: z.number(),
        missionsWon: z.number(),
        missionsLost: z.number(),
        kills: z.number(),
        deaths: z.number(),
        shots: z.number(),
        hits: z.number(),
        players: z.number(),
    })
    .openapi('StatsItem');

registry.registerPath({
    method: 'get',
    path: '/api/v1/h1/stats',
    summary: 'Statistics timeseries for a season (cursor-paginated)',
    description:
        'Key-gated. Per-bucket kill/death/mission/player statistics over `h1_statistic`. Tiered Cache-Control + ETag (304 via `If-None-Match`). Rate-limited per IP (`history_read`).',
    request: {
        query: z.object({
            season: seasonParam,
            enemy: enemyParam,
            from: fromParam,
            to: toParam,
            limit: limitParam,
            cursor: cursorParam,
            order: orderParam,
        }),
    },
    responses: {
        200: jsonOk(
            'Statistics page. Carries RateLimit-*, Cache-Control, and ETag headers.',
            envelope(
                z.object({
                    season: z.number(),
                    bucketSize: z
                        .number()
                        .openapi({ description: 'Bucket width (seconds).' }),
                    items: z.array(StatsItemSchema),
                    page: pageSchema,
                }),
            ),
        ),
        304: { description: 'Not Modified (when If-None-Match matches the ETag).' },
        ...v1ErrorResponses(),
    },
});

// /api/v1/h1/season - GET
const SeasonItemSchema = z
    .object({
        season: z.number(),
        isCurrent: z.boolean(),
        lastUpdated: z.string().nullable(),
        introductionOrder: z
            .array(factionSlug)
            .openapi({ description: 'Faction slugs in introduction order.' }),
        pointsMax: z
            .object({ bugs: z.number(), cyborgs: z.number(), illuminate: z.number() })
            .openapi({ description: 'Points required per faction, slug-keyed.' }),
        seasonDuration: z.number(),
    })
    .openapi('SeasonItem');

registry.registerPath({
    method: 'get',
    path: '/api/v1/h1/season',
    summary: 'Season metadata (introduction order, points_max, duration)',
    description:
        'Key-gated. Returns an array of season-metadata objects; pass the repeatable `season` param for several seasons (defaults to `current`). Cache-Control is `current-season` when the live season is included, else `closed-season`. Rate-limited per IP (`public_read`).',
    request: {
        query: z.object({
            season: z.string().optional().openapi({
                description:
                    "Repeatable: pass multiple `season=` for several seasons. Each is a number or 'current' (default).",
                example: 'current',
            }),
        }),
    },
    responses: {
        200: jsonOk(
            'Array of season metadata. Carries RateLimit-* and Cache-Control headers.',
            envelope(z.array(SeasonItemSchema)),
        ),
        ...v1ErrorResponses(),
    },
});

// /api/v1/h1/map - GET
const MapRegionSchema = z
    .object({
        id: z
            .number()
            .openapi({ description: 'Region number (1–11, or 0 for Super Earth).' }),
        region: z.string(),
        capital: z.string(),
        points: z.number(),
        pointsMax: z.number(),
        percent: z.number().openapi({ description: 'Sector progress, 0–100.' }),
        status: z.string().openapi({
            description:
                'captured | in_progress | lost | active. Super Earth is `lost` when the war ended with its fall.',
        }),
        event: z.string().openapi({ description: 'Active event marker, or empty.' }),
    })
    .openapi('MapRegion');

const MapEventSchema = z
    .object({
        type: z.string(),
        enemy: factionSlug.nullable(),
        enemyId: z.number(),
        region: z.number(),
        status: z.string(),
        points: z.number(),
        pointsMax: z.number(),
        startTime: z.number(),
        endTime: z.number(),
    })
    .openapi('MapEvent');

registry.registerPath({
    method: 'get',
    path: '/api/v1/h1/map',
    summary: 'Render-ready galaxy map (per-faction fronts)',
    description:
        'Key-gated. Returns the computed galaxy ownership as per-faction fronts (`bugs`/`cyborgs`/`illuminate`/`superEarth`), each an id-sorted array of regions. `at=latest` only for now (historical reconstruction is deferred). Rate-limited per IP (`public_read`); `latest` Cache-Control.',
    request: {
        query: z.object({
            season: seasonParam,
            at: z.string().optional().openapi({
                description:
                    '`latest` only for now (historical `at=<datetime>` not yet supported).',
                example: 'latest',
            }),
            enemy: enemyParam,
            events: z.enum(['active', 'none']).optional().openapi({
                description: 'Whether to overlay active events (default `active`).',
            }),
        }),
    },
    responses: {
        200: jsonOk(
            'Galaxy map. Carries RateLimit-* and Cache-Control headers.',
            envelope(
                z.object({
                    season: z.number(),
                    bucket: z.number(),
                    events: z.enum(['active', 'none']),
                    // Per-front .optional() rather than .partial(): .partial() made
                    // every front optional in one stroke, so a contract test could not
                    // tell "filtered out by ?enemy=" from "dropped by a regression".
                    fronts: z
                        .object({
                            bugs: z.array(MapRegionSchema).optional(),
                            cyborgs: z.array(MapRegionSchema).optional(),
                            illuminate: z.array(MapRegionSchema).optional(),
                            superEarth: z.array(MapRegionSchema).optional(),
                        })
                        .openapi({
                            description:
                                'Per-faction fronts. All four are present unless narrowed by `enemy`, in which case only the requested faction (and `superEarth`) appears.',
                        }),
                    activeEvents: z.array(MapEventSchema),
                }),
            ),
        ),
        ...v1ErrorResponses(),
    },
});

// Generate OpenAPI spec
export function generateOpenApiSpec() {
    const generator = new OpenApiGeneratorV3(registry.definitions);

    return generator.generateDocument({
        openapi: '3.0.0',
        info: {
            title: 'Helldivers 1 API',
            version: '1.0.0',
            description:
                'Public API for Helldivers 1 historic game data: keyed GET endpoints under `/api/h1`, and `/api/h1/rebroadcast` for programs of the official HD1 API. The `/api/v1/h1/*` endpoints go away when their replacements are complete.',
        },
        servers: [{ url: SITE_URL }],
        security: [{ [bearerKey.name]: [] }],
    });
}
