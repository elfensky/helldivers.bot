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
    401: jsonError('API key missing, malformed, or unknown.'),
    ...(notFound ? { 404: jsonError('Season not found.') } : {}),
    429: jsonError('Rate limit exceeded. Check `RateLimit-*` and `Retry-After` headers.'),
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
    description: 'API key from /profile/api-keys, sent as Bearer <key>.',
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
                .openapi({ description: 'Machine-readable error code.' }),
            message: z
                .string()
                .openapi({ description: 'Human-readable message; wording may change.' }),
            parameter: z
                .string()
                .nullable()
                .openapi({ description: 'Name of the invalid parameter, or null.' }),
        }),
    })
    .openapi('PublicError');

const publicErrorOf = (description) => ({
    description,
    content: { 'application/json': { schema: PublicErrorSchema } },
});

/** The answers that each keyed GET endpoint can give besides its data. */
const publicErrors = {
    304: { description: 'Not modified (`If-None-Match` matched the current `ETag`).' },
    400: publicErrorOf('Invalid, unknown, or repeated parameter.'),
    401: publicErrorOf('API key is missing or unknown.'),
    403: publicErrorOf('API key is disabled or its owner is banned.'),
    429: publicErrorOf('Rate limit exceeded. Wait `Retry-After` seconds.'),
    500: publicErrorOf('Internal server error.'),
    503: publicErrorOf('Database unavailable.'),
};

const timeField = (description) =>
    z.string().openapi({ description, example: '2026-07-21T23:00:47Z' });
const sectorField = z.number().openapi({
    description: '1–10 for sectors, 11 for enemy homeworld, 0 for Super Earth.',
});

const warShape = {
    war: z.number().openapi({ description: 'War number.', example: 160 }),
    status: z.enum(['running', 'won', 'lost']),
    startedAt: timeField('First stored snapshot of the war.'),
    endedAt: timeField('End of the war, or null while running.').nullable(),
    durationSeconds: z
        .number()
        .nullable()
        .openapi({ description: 'War duration in seconds, or null while running.' }),
    decidedBy: factionSlug.nullable().openapi({
        description:
            'Won war: last faction defeated. Lost war: faction that took Super Earth. Null if unknown.',
    }),
    counts: z
        .object({
            defendsWon: z.number(),
            defendsLost: z.number(),
            attacksWon: z.number(),
            attacksLost: z.number(),
        })
        .openapi({ description: 'Completed battle counts.' }),
    snapshotSeconds: z.number().nullable().openapi({
        description:
            'Typical seconds between snapshots: 900 from war 158 on, ~86400 before war 157 (war 157 has both). Null if only one snapshot exists.',
    }),
    hasStatistics: z.boolean().openapi({
        description:
            'True when player, kill, and mission stats are stored (from 2026-05-13 on).',
    }),
};

export const WarSchema = z.object(warShape).openapi('War');

const statisticField = z.number().nullable();
const statisticShape = {
    players: statisticField.openapi({ description: 'Players online at that moment.' }),
    missions: statisticField,
    missionsWon: statisticField,
    kills: statisticField,
    deaths: statisticField,
    accidentals: statisticField.openapi({
        description:
            'Friendly-fire deaths. Upstream Illuminate data in war 159 is corrupted.',
    }),
    shots: statisticField,
    hits: statisticField,
};
const WarFactionSchema = z
    .object({
        faction: factionSlug,
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: '`hidden` means the faction has not joined the war yet.',
        }),
        joinedAt: timeField(
            'First time active in the war, or null if hidden.',
        ).nullable(),
        points: z
            .number()
            .openapi({ description: 'Current Helldivers campaign points.' }),
        pointsMax: z
            .number()
            .nullable()
            .openapi({ description: 'Points needed to capture all ten sectors.' }),
        sectorsHeld: z.number().nullable().openapi({
            description: 'Sectors held by Helldivers, or null while hidden.',
        }),
        front: z
            .object({ sector: sectorField, percent: z.number() })
            .nullable()
            .openapi({ description: 'Active contested sector, or null if not active.' }),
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
        startedAt: timeField('Battle start time.'),
        endsAt: timeField('Battle end time, or deadline while active.'),
        points: z.number(),
        pointsMax: z.number(),
        playersAtStart: z.number().nullable(),
        progress: z
            .array(z.object({ time: timeField('Snapshot time.'), points: z.number() }))
            .nullable()
            .openapi({
                description:
                    'Points recorded every 15 minutes, or null for older battles without progress history.',
            }),
    })
    .openapi('WarEvent');

const WarTimelineEntrySchema = z
    .object({
        time: timeField('Event time.'),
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
                'For sector and faction entries: the change occurred at most this many seconds before `time`.',
        }),
        eventId: z.string().nullable().optional().openapi({
            description: 'Related battle ID, or null.',
        }),
    })
    .openapi('WarTimelineEntry');

export const WarDetailsSchema = z
    .object({
        ...warShape,
        factions: z
            .array(WarFactionSchema)
            .openapi({ description: 'Latest state of each faction in this war.' }),
        events: z
            .array(WarEventSchema)
            .openapi({ description: 'All battles, oldest first.' }),
        timeline: z
            .array(WarTimelineEntrySchema)
            .openapi({ description: 'War timeline, oldest first.' }),
    })
    .openapi('WarDetails');

registry.registerPath({
    method: 'get',
    path: '/api/h1/wars',
    security: [{ [bearerKey.name]: [] }],
    summary: 'List all wars',
    description:
        'All wars since 2015, newest first, with dates, outcomes, and battle counts. 120 requests/min per key.',
    responses: {
        200: jsonOk('List of wars.', z.object({ data: z.array(WarSchema) })),
        ...publicErrors,
    },
});

registry.registerPath({
    method: 'get',
    path: '/api/h1/wars/{war}',
    security: [{ [bearerKey.name]: [] }],
    summary: 'Get full details for one war',
    description:
        'Outcome, final faction state, battles, and timeline for one war. Wars 1–156 have daily snapshots, so a sector that flipped twice in one day can be missing from the timeline. 120 requests/min per key.',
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
        200: jsonOk('War details.', z.object({ data: WarDetailsSchema })),
        ...publicErrors,
        404: publicErrorOf('War not found.'),
    },
});

const mapSectorStatus = z.enum(['captured', 'in_progress', 'lost', 'absent']).openapi({
    description:
        '`captured`: held by Helldivers. `absent`: faction has not joined the war yet.',
});
const activeEventId = z
    .string()
    .nullable()
    .openapi({ description: 'Active battle ID here, or null.' });
const WarFrontSchema = z
    .object({
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: '`hidden` means the faction has not joined the war yet.',
        }),
        sectorsHeld: z.number().nullable().openapi({
            description:
                'Sectors held by Helldivers, or null while hidden (0 during a Super Earth defense against this faction).',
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
                            'Sector completion percentage, or null for past homeworld assaults (see `progress` in `/api/h1/wars/{war}`).',
                    }),
                    eventId: activeEventId,
                }),
            )
            .openapi({ description: 'Sectors 1–10 followed by the homeworld (11).' }),
    })
    .openapi('WarFront');

export const WarMapSchema = z
    .object({
        war: z.number().openapi({ description: 'War number.', example: 160 }),
        at: timeField('Timestamp shown by the map.'),
        basedOn: z
            .object({
                before: timeField('Latest stored snapshot at or before `at`.'),
                after: timeField(
                    'Earliest stored snapshot after `at`, or null if none.',
                ).nullable(),
            })
            .openapi({
                description:
                    'Snapshots used to interpolate the map. Closer timestamps yield higher accuracy.',
            }),
        fronts: z.object({
            bugs: WarFrontSchema,
            cyborgs: WarFrontSchema,
            illuminate: WarFrontSchema,
        }),
        superEarth: z.object({
            status: z
                .enum(['captured', 'lost'])
                .openapi({ description: '`lost` when Super Earth fell.' }),
            eventId: activeEventId,
        }),
    })
    .openapi('WarMap');

registry.registerPath({
    method: 'get',
    path: '/api/h1/map',
    security: [{ [bearerKey.name]: [] }],
    summary: 'Get the galaxy map now or at a past time',
    description:
        'Sector ownership and active battles for all factions. The `at` timestamp selects the war; times between wars return the end of the preceding war. 120 requests/min per key.',
    request: {
        query: z.object({
            at: z.string().optional().openapi({
                description:
                    'Past UTC date or timestamp. Omit for the latest stored state.',
                example: '2026-08-15T12:00:00Z',
            }),
        }),
    },
    responses: {
        200: jsonOk('Galaxy map.', z.object({ data: WarMapSchema })),
        ...publicErrors,
        404: publicErrorOf('Timestamp is before the first recorded war.'),
    },
});

const HistoryFactionSchema = z
    .object({
        status: z.enum(['hidden', 'active', 'defeated']).openapi({
            description: '`hidden` means the faction has not joined the war yet.',
        }),
        points: z
            .number()
            .openapi({ description: 'Current Helldivers campaign points.' }),
        pointsTaken: z
            .number()
            .openapi({ description: '`points_taken` from the official API.' }),
        ...statisticShape,
    })
    .openapi('HistoryFaction');

export const HistoryEntrySchema = z
    .object({
        time: timeField(
            'Interval start in UTC. Values come from the last snapshot in the interval.',
        ),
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
    summary: 'Get war metrics over time',
    description:
        'Time-series snapshots (oldest first) by day, hour, or 15 minutes for one war, a time range, or all wars. Two wars sharing an interval get separate entries; empty intervals are omitted. Counters grow across a war except `players` (point-in-time); all stats are null before 2026-05-13. 30 requests/min per key.',
    request: {
        query: z.object({
            war: z.string().optional().openapi({
                description: 'War number. Omit for all wars.',
                example: '160',
            }),
            from: z.string().optional().openapi({
                description:
                    'Inclusive UTC start date or timestamp (matches entry `time`).',
                example: '2026-08-01',
            }),
            to: z.string().optional().openapi({
                description: 'Exclusive UTC end date or timestamp.',
                example: '2026-09-01',
            }),
            interval: z.enum(['1d', '1h', '15m']).optional().openapi({
                description:
                    'Bucket interval (default `1d`). Wars 1–156 only have daily snapshots.',
            }),
            limit: z.string().optional().openapi({
                description: 'Max entries per page: 1–6000 (default 6000).',
                example: '1000',
            }),
            cursor: z.string().optional().openapi({
                description:
                    '`nextCursor` from the previous response. Keep other parameters unchanged.',
            }),
        }),
    },
    responses: {
        200: jsonOk(
            'Time-series entries, oldest first.',
            z.object({
                data: z.array(HistoryEntrySchema),
                nextCursor: z.string().nullable().openapi({
                    description:
                        'Pass as `cursor` for the next page, or null on the last page.',
                    example: '1785542400-160',
                }),
            }),
        ),
        ...publicErrors,
        404: publicErrorOf(
            'War not found, or time range ends before the first recorded war.',
        ),
    },
});

// /api/h1/campaign - GET (deprecated)
registry.registerPath({
    method: 'get',
    path: '/api/h1/campaign',
    deprecated: true,
    security: [],
    summary: 'Get campaign data (deprecated)',
    description:
        'Deprecated — use `GET /api/h1/wars/{war}` or `GET /api/h1/history`. Returns campaign data for `season` (or the latest season if omitted), fetching from upstream if missing locally.',
    request: {
        query: z.object({
            season: z.string().optional().openapi({
                description: 'Season number to fetch.',
                example: '1',
            }),
        }),
    },
    responses: {
        200: jsonOk('Campaign data.', envelope(z.any())),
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
                    'Official HD1 API action. `get_campaign_status` and `get_snapshots` are supported; the other three return 501.',
            }),
        season: z.number().int().positive().optional().openapi({
            description: 'Required when `action` is `get_snapshots`.',
            minimum: 1,
        }),
    })
    .openapi('RebroadcastFormData');

registry.registerPath({
    method: 'post',
    path: '/api/h1/rebroadcast',
    summary: 'Copy of the official HD1 API',
    description:
        'For tools built against the official HD1 API. Returns its response format inside `data`, rebuilt from the stored data. Omits the four `statistics` event counters, `max_event_id`, and per-faction `season`. Requires an API key. 60 requests/min per key.',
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
        200: jsonOk('Success.', envelope(z.any())),
        400: jsonError('Invalid content type, action, or parameters.'),
        401: jsonError('API key missing, malformed, or unknown.'),
        403: jsonError('API key is disabled or its owner is banned.'),
        404: jsonError('Season not found.'),
        405: jsonError('Method not allowed.'),
        429: jsonError(
            'Rate limit exceeded. Check `RateLimit-*` and `Retry-After` headers.',
        ),
        501: jsonError(
            'Action recognized but not implemented (`get_available_entitlements`, `get_leaderboards`, `get_usernames`).',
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
    summary: 'Campaign status — latest or paginated history (legacy)',
    description:
        'Legacy endpoint — use `GET /api/h1/wars/{war}` or `GET /api/h1/history`. Key-gated and rate-limited per IP (120/min for `mode=latest`, 30/min for `mode=history`). History reads support `ETag` / `If-None-Match` (304).',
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
    summary: 'Season statistics timeseries (legacy)',
    description:
        'Legacy endpoint — use `GET /api/h1/history`. Key-gated and rate-limited per IP (30/min). Supports `ETag` / `If-None-Match` (304).',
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
    summary: 'Season metadata (legacy)',
    description:
        'Legacy endpoint — use `GET /api/h1/wars` or `GET /api/h1/wars/{war}`. Key-gated and rate-limited per IP (120/min). Pass multiple `season=` params to fetch several seasons.',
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
    summary: 'Galaxy map per faction (legacy)',
    description:
        'Legacy endpoint — use `GET /api/h1/map`. Key-gated and rate-limited per IP (120/min). Only supports `at=latest`.',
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
                'Public API for Helldivers 1 war history, galaxy maps, and statistics. Use the keyed GET endpoints under `/api/h1` or `POST /api/h1/rebroadcast`. `/api/v1/h1/*` and `/api/h1/campaign` are deprecated.',
        },
        servers: [{ url: SITE_URL }],
        security: [{ [bearerKey.name]: [] }],
    });
}
