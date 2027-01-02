import { generateOpenApiSpec } from '@/shared/utils/api/openapiRegistry.mjs';
import EndpointCard from './EndpointCard';

export const metadata = {
    title: 'API | Helldivers Bot',
    description:
        'Public JSON API for Helldivers 1 war history, galaxy maps, statistics, and official-API rebroadcast.',
    alternates: { canonical: '/docs/api' },
    openGraph: { url: '/docs/api' },
};

/** @param {{ children: import('react').ReactNode }} props - Code inside a sentence. */
function Code({ children }) {
    return <code className="font-mono text-small text-text">{children}</code>;
}

const EXAMPLE = `curl -H "Authorization: Bearer <key>" https://helldivers.bot/api/h1/wars/162

{ "data": {
  "war": 162,
  "status": "won",
  "startedAt": "2026-11-04T05:03:48Z",
  "endedAt": "2026-12-14T13:14:01Z",
  "decidedBy": "illuminate",
  "counts": { "defendsWon": 19, "defendsLost": 36, "attacksWon": 3, "attacksLost": 5 },
  "factions": [ ... ],
  "events": [ ... ],
  "timeline": [ ... ],
  ...
} }`;

const ERROR_EXAMPLE = `{ "error": { "code": "invalid_parameter", "parameter": "war", "message": "Use the number of a war, such as 160." } }`;

export default function ApiReferencePage() {
    const spec = generateOpenApiSpec();
    const paths = Object.entries(spec.paths);
    const schemas = spec.components?.schemas ?? {};

    return (
        <>
            <h1 className="font-display text-primary">API</h1>
            <p className="mt-2 mb-6 leading-[1.7] text-text-muted">
                Read Helldivers 1 war history, galaxy maps, and statistics as JSON. Sign
                in and create a free API key at <Code>/profile/api-keys</Code> (up to 5
                per account), then send it as{' '}
                <Code>Authorization: Bearer &lt;key&gt;</Code>. Import the{' '}
                <a
                    href="/api/openapi.json"
                    className="text-primary underline"
                    data-umami-event="docs-open-openapi"
                >
                    OpenAPI spec
                </a>{' '}
                into Swagger, Postman, or a client generator.
            </p>

            <div className="mb-8 border border-ghost bg-surface-1 p-4">
                <h2 className="mb-3 font-display text-h3 text-primary">Quick start</h2>
                <dl className="mb-4 flex flex-col gap-2">
                    <div>
                        <dt className="font-mono text-small text-text">
                            GET /api/h1/wars
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            List every war since 2015, newest first, with dates, outcomes,
                            and battle counts.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            GET /api/h1/wars/&#123;war&#125;
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            Full record for one war: outcome, final faction state, every
                            battle, and a timeline.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            GET /api/h1/map
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            Current galaxy map, or pass{' '}
                            <Code>?at=2026-08-15T12:00:00Z</Code> for any past moment.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            GET /api/h1/history
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            Metrics over time. Pass <Code>?war=160&amp;interval=1h</Code>{' '}
                            for one war per hour, or omit parameters for all wars per day.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            POST /api/h1/rebroadcast
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            A copy of the official HD1 API, for tools built against it.
                            Stays supported.
                        </dd>
                    </div>
                </dl>

                <pre className="mb-4 overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                    {EXAMPLE}
                </pre>

                <h3 className="mb-2 font-mono text-body text-text">
                    Limits, caching, and data notes
                </h3>
                <ul className="mb-4 flex list-disc flex-col gap-1 pl-5 text-body leading-[1.7] text-text-muted">
                    <li>
                        <strong>Rate limits:</strong> 120 requests/min per key (30/min on{' '}
                        <Code>/api/h1/history</Code>, 60/min on{' '}
                        <Code>/api/h1/rebroadcast</Code>). Read <Code>RateLimit-*</Code>{' '}
                        and <Code>Retry-After</Code> headers.
                    </li>
                    <li>
                        <strong>Caching:</strong> send the previous <Code>ETag</Code> in{' '}
                        <Code>If-None-Match</Code> to receive an empty <Code>304</Code>{' '}
                        when nothing changed.
                    </li>
                    <li>
                        <strong>Pagination:</strong> <Code>/api/h1/history</Code> returns
                        at most 6,000 entries per page. Pass a non-null{' '}
                        <Code>nextCursor</Code> as <Code>cursor</Code> for the next page.
                    </li>
                    <li>
                        <strong>Formats:</strong> timestamps are UTC ISO 8601; durations
                        are in seconds; unknown values are <Code>null</Code>, never 0.
                        Player, kill, and mission stats begin on 2026-05-13.
                    </li>
                    <li>
                        <strong>Snapshot density:</strong> wars 1–156 have one snapshot
                        per day, war 157 is mixed, and war 158+ has one every 15 minutes.
                        Old timelines can miss sectors that flipped twice in one day;{' '}
                        <Code>accuracySeconds</Code> gives the margin.
                    </li>
                    <li>
                        <strong>Past map accuracy:</strong> between snapshots,{' '}
                        <Code>/api/h1/map</Code> interpolates using the two times in{' '}
                        <Code>basedOn</Code>. Tested on wars 158–162: at least 99.8% of
                        fronts match at 15-minute density, and at least 97.8% at daily
                        density.
                    </li>
                </ul>

                <h3 className="mb-2 font-mono text-body text-text">Errors</h3>
                <p className="mb-2 text-body leading-[1.7] text-text-muted">
                    An error from <Code>wars</Code>, <Code>map</Code> or{' '}
                    <Code>history</Code> returns a machine-readable <Code>code</Code>, the
                    bad <Code>parameter</Code> (or <Code>null</Code>), and a{' '}
                    <Code>message</Code>. Unknown or repeated parameters return{' '}
                    <Code>400</Code>.
                </p>
                <pre className="overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                    {ERROR_EXAMPLE}
                </pre>
            </div>

            <div className="mb-8 border border-ghost bg-surface-1 p-4">
                <h2 className="mb-3 font-display text-h3 text-primary">
                    Rebroadcast, deprecated, and internal routes
                </h2>
                <div className="mb-4">
                    <h3 className="mb-1 font-mono text-body text-text">
                        Envelope for rebroadcast and legacy routes
                    </h3>
                    <p className="mb-2 text-body leading-[1.7] text-text-muted">
                        <Code>/api/h1/rebroadcast</Code>, <Code>/api/v1/h1/*</Code>, and{' '}
                        <Code>/api/h1/campaign</Code> wrap responses in an older envelope
                        where <Code>time</Code> is elapsed milliseconds and{' '}
                        <Code>message</Code> is the HTTP status text.
                    </p>
                    <pre className="overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                        {`// Success
{ "time": 42.5, "code": 200, "message": "OK", "data": { ... } }

// Error
{ "time": 42.5, "code": 400, "message": "Bad Request", "error": "details" }`}
                    </pre>
                </div>
                <dl className="flex flex-col gap-3">
                    <div>
                        <dt className="font-mono text-small text-text">
                            POST /api/h1/rebroadcast
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            Returns the official response format inside <Code>data</Code>.
                            Missing: <Code>max_event_id</Code>, the <Code>season</Code> of
                            each faction, and four counters in <Code>statistics</Code> (
                            <Code>defend_events</Code>,{' '}
                            <Code>successful_defend_events</Code>,{' '}
                            <Code>attack_events</Code>,{' '}
                            <Code>successful_attack_events</Code>). Requires an API key.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/v1/h1/* · /api/h1/campaign
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            <strong className="text-text">Deprecated.</strong> Do not use
                            in new integrations; they will be removed once all{' '}
                            <Code>/api/h1</Code> replacements are complete.{' '}
                            <Code>/api/v1/h1/*</Code> requires a key and is rate-limited
                            per IP; <Code>/api/h1/campaign</Code> requires no key.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/h1/live · /api/h1/update
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            <strong className="text-text">Internal only.</strong> The
                            dashboard feed and worker trigger (<Code>UPDATE_KEY</Code>
                            -gated). Excluded from the public spec below and subject to
                            change without notice.
                        </dd>
                    </div>
                </dl>
            </div>

            <h2 className="mb-3 font-display text-h3 text-primary">Endpoints</h2>
            <div className="flex flex-col gap-3">
                {paths.map(([path, methods]) => (
                    <EndpointCard
                        key={path}
                        path={path}
                        methods={methods}
                        schemas={schemas}
                    />
                ))}
            </div>
        </>
    );
}
