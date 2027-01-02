import { generateOpenApiSpec } from '@/shared/utils/api/openapiRegistry.mjs';
import EndpointCard from './EndpointCard';

export const metadata = {
    title: 'API | Helldivers Bot',
    description:
        'API documentation for the Helldivers Bot API — endpoints, request/response schemas, and authentication.',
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
                Get the full record of each Helldivers 1 war as JSON. You need an API key.
                It is free: sign in and create one on your profile page. Load the{' '}
                <a
                    href="/api/openapi.json"
                    className="text-primary underline"
                    data-umami-event="docs-open-openapi"
                >
                    OpenAPI file
                </a>{' '}
                in Swagger, Postman or a code generator to get all endpoints at once.
            </p>

            <div className="mb-8 border border-ghost bg-surface-1 p-4">
                <h2 className="mb-3 font-display text-h3 text-primary">War archive</h2>
                <p className="mb-2 text-body leading-[1.7] text-text-muted">
                    <Code>GET /api/h1/wars</Code> lists all wars.{' '}
                    <Code>GET /api/h1/wars/&#123;war&#125;</Code> gives one war: the
                    result, the last state of each faction, each battle, and a timeline of
                    all that happened. <Code>GET /api/h1/map</Code> gives the map now, and{' '}
                    <Code>/api/h1/map?at=2026-08-15T12:00:00Z</Code> gives the map at that
                    moment. <Code>GET /api/h1/history</Code> gives the numbers over time:{' '}
                    <Code>/api/h1/history?war=160&amp;interval=1h</Code> is one war per
                    hour, and without parameters it is all wars per day.
                </p>
                <pre className="mb-4 overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                    {EXAMPLE}
                </pre>
                <ul className="mb-4 flex list-disc flex-col gap-1 pl-5 text-body leading-[1.7] text-text-muted">
                    <li>Times are ISO 8601 in UTC. Durations are in seconds.</li>
                    <li>
                        A value that is not known is <Code>null</Code>, never 0. Players,
                        kills and missions are stored from 2026-05-13 on.
                    </li>
                    <li>
                        Wars 1 to 156 have one stored moment per day. War 157 has both
                        kinds, and later wars have one per 15 minutes. So a sector that
                        changed twice on one day can be absent from an old timeline.{' '}
                        <Code>accuracySeconds</Code> says how exact a time is.
                    </li>
                    <li>
                        Between two stored moments, the map is calculated.{' '}
                        <Code>basedOn</Code> gives the two moments. In a test on wars 158
                        to 162, 99.8 % or more of the fronts were equal to the stored
                        state with one moment per 15 minutes. With one moment per day,
                        97.8 % or more were equal to that result.
                    </li>
                    <li>
                        The history has at most 6,000 entries per answer. If{' '}
                        <Code>nextCursor</Code> is not <Code>null</Code>, send it as{' '}
                        <Code>cursor</Code> to get the next ones.
                    </li>
                    <li>
                        Each key can send 120 requests per minute, and 30 for the history.
                        The <Code>RateLimit-*</Code> headers say how many are left.
                    </li>
                    <li>
                        Send the <Code>ETag</Code> of the last answer as{' '}
                        <Code>If-None-Match</Code>. You get an empty 304 if nothing
                        changed.
                    </li>
                </ul>
                <p className="mb-2 text-body leading-[1.7] text-text-muted">
                    Each error has a code for your program and a message for you. An
                    unknown parameter is an error too.
                </p>
                <pre className="overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                    {ERROR_EXAMPLE}
                </pre>
            </div>

            <div className="mb-8 border border-ghost bg-surface-1 p-4">
                <h2 className="mb-3 font-display text-h3 text-primary">
                    Older endpoints and rebroadcast
                </h2>
                <div className="mb-4">
                    <h3 className="mb-1 font-mono text-body text-text">
                        Standard Envelope
                    </h3>
                    <p className="mb-2 text-body leading-[1.7] text-text-muted">
                        Used by <Code>/api/v1/h1/*</Code>, <Code>/api/h1/campaign</Code>{' '}
                        and <Code>/api/h1/rebroadcast</Code>. The{' '}
                        <code className="font-mono text-small text-text">time</code> field
                        is elapsed milliseconds (floating-point). The{' '}
                        <code className="font-mono text-small text-text">message</code>{' '}
                        field is derived from the HTTP status code.
                    </p>
                    <pre className="overflow-x-auto bg-surface-2 p-3 font-mono text-small text-text">
                        {`// Success
{ "time": 42.5, "code": 200, "message": "OK", "data": { ... } }

// Error
{ "time": 42.5, "code": 400, "message": "Bad Request", "error": "details" }`}
                    </pre>
                </div>
                <div className="mb-4">
                    <h3 className="mb-1 font-mono text-body text-text">Rebroadcast</h3>
                    <p className="text-body leading-[1.7] text-text-muted">
                        The answer of the official API is in the <Code>data</Code> field.
                        The four event counters of <Code>statistics</Code> are absent (
                        <Code>defend_events</Code>, <Code>successful_defend_events</Code>,{' '}
                        <Code>attack_events</Code> and{' '}
                        <Code>successful_attack_events</Code>). So are{' '}
                        <Code>max_event_id</Code> and the <Code>season</Code> of each
                        faction.
                    </p>
                </div>
                <div>
                    <h3 className="mb-1 font-mono text-body text-text">Authentication</h3>
                    <p className="text-body leading-[1.7] text-text-muted">
                        The war archive,{' '}
                        <code className="font-mono text-small text-text">
                            /api/v1/h1/*
                        </code>{' '}
                        and{' '}
                        <code className="font-mono text-small text-text">
                            /api/h1/rebroadcast
                        </code>{' '}
                        require a user API key via{' '}
                        <code className="font-mono text-small text-text">
                            Authorization: Bearer &lt;key&gt;
                        </code>
                        . Keys are created and managed from the user dashboard.{' '}
                        <code className="font-mono text-small text-text">
                            /api/h1/update
                        </code>{' '}
                        is internal (worker-only, Bearer token must match{' '}
                        <code className="font-mono text-small text-text">UPDATE_KEY</code>
                        ).{' '}
                        <code className="font-mono text-small text-text">
                            /api/h1/live
                        </code>{' '}
                        is the dashboard&apos;s own feed — internal, not part of the
                        public contract.{' '}
                        <code className="font-mono text-small text-text">
                            /api/h1/campaign
                        </code>{' '}
                        is public but deprecated.
                    </p>
                </div>
            </div>

            <div className="mb-8 border border-ghost bg-surface-1 p-4">
                <h2 className="mb-3 font-display text-h3 text-primary">
                    Which endpoints to use
                </h2>
                <p className="mb-4 text-body leading-[1.7] text-text-muted">
                    The API has no version numbers. <Code>/api/v1/h1/*</Code> and{' '}
                    <Code>/api/h1/campaign</Code> still work, but they go away when the
                    new endpoints under <Code>/api/h1</Code> are complete. Use the new
                    ones for a new program. The reference below lists the{' '}
                    <strong className="text-text">public endpoints only</strong>.
                </p>
                <dl className="flex flex-col gap-3">
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/h1/wars · /api/h1/map · /api/h1/history
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            The war archive, the map at any moment, and the numbers over
                            time. Needs an API key.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">/api/v1/h1/*</dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            <strong className="text-text">Going away.</strong> Needs an
                            API key.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/h1/rebroadcast
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            A copy of the official HD1 API, for programs that were made
                            for it. It stays. Needs an API key.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/h1/live · /api/h1/update
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            <strong className="text-text">Internal</strong> — the
                            dashboard&apos;s rich live feed and the worker&apos;s update
                            trigger (
                            <code className="font-mono text-small text-text">
                                UPDATE_KEY
                            </code>
                            -gated). Not part of the public contract and excluded from the
                            spec below; they can change without notice.
                        </dd>
                    </div>
                    <div>
                        <dt className="font-mono text-small text-text">
                            /api/h1/campaign
                        </dt>
                        <dd className="text-body leading-[1.7] text-text-muted">
                            <strong className="text-text">Going away.</strong>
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
