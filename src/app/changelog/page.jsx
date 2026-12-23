import { readFileSync } from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { KINDS, parseChangelog } from '@/features/changelog/parseChangelog.mjs';
import { groupBy } from '@/shared/utils/groupBy.mjs';

export const metadata = {
    title: 'Changelog | Helldivers Bot',
    description:
        'What is new, better and fixed on helldivers.bot, version by version, in plain words.',
    alternates: { canonical: '/changelog' },
    openGraph: { type: 'website', url: '/changelog' },
};

// Read once for each server start. The build reads it too, so a build without the file fails.
const releases = parseChangelog(
    readFileSync(path.join(process.cwd(), 'CHANGELOG.md'), 'utf8'),
);

const OPEN_MONTHS = 3;
const LABEL_STYLE = {
    New: 'border-primary bg-primary text-surface-0',
    Better: 'border-primary text-primary',
    Fixed: 'border-text text-text',
};

/**
 * @param {string} date - `2026-12-10`
 * @param {Intl.DateTimeFormatOptions} options - the parts to show
 */
const format = (date, options) =>
    new Date(date).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

/**
 * @param {import('@/features/changelog/parseChangelog.mjs').Release[]} list - versions
 * @param {string} kind - New, Better or Fixed
 */
const count = (list, kind) =>
    list.flatMap(({ notes }) => notes).filter((note) => note.kind === kind).length;

/** Shows `code` in a note as code. A note has no other markup. */
function NoteText({ text }) {
    return text.split('`').map((part, i) =>
        i % 2 ?
            // eslint-disable-next-line @eslint-react/no-array-index-key -- fixed text, never reordered
            <code key={i} className="bg-surface-3 px-1 font-mono text-small break-words">
                {part}
            </code>
        :   part,
    );
}

function Release({ version, date, summary, notes }) {
    const byKind = groupBy(notes, ({ kind }) => kind);
    return (
        <article id={`v${version}`} className="scroll-mt-24 border-t border-ghost py-6">
            {date && (
                <h3 className="flex flex-row flex-wrap items-baseline gap-x-3 normal-case sm:flex">
                    Version {version}
                    <time dateTime={date} className="font-body text-small font-normal">
                        {format(date, { day: 'numeric', month: 'long' })}
                    </time>
                </h3>
            )}
            {summary && <p className="mt-1 mb-0">{summary}</p>}
            {KINDS.filter((kind) => byKind.has(kind)).map((kind) => (
                <div
                    key={kind}
                    className="mt-4 grid gap-x-4 gap-y-2 sm:grid-cols-[4.5rem_minmax(0,1fr)]"
                >
                    <h4
                        className={`self-start justify-self-start border px-2 py-0.5 text-small font-bold normal-case ${LABEL_STYLE[kind]}`}
                    >
                        {kind}
                    </h4>
                    <ul className="flex flex-col gap-2">
                        {byKind.get(kind)?.map(({ text }) => (
                            <li key={text}>
                                <NoteText text={text} />
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </article>
    );
}

export default async function ChangelogPage({ searchParams }) {
    const { show } = await searchParams;
    const selected = KINDS.find((kind) => kind.toLowerCase() === show);
    const visible = releases
        .map((release) => ({
            ...release,
            notes: release.notes.filter(({ kind }) => !selected || kind === selected),
        }))
        .filter(({ notes }) => notes.length > 0);
    const months = groupBy(visible, ({ date }) =>
        date ? format(date, { month: 'long', year: 'numeric' }) : 'Coming next',
    );

    return (
        <div className="gutters py-8 *:mx-auto *:max-w-3xl sm:py-12">
            <div>
                <h1>Changelog</h1>
                <p className="mt-2">
                    What is new, better and fixed on this site. The newest version is at
                    the top.
                </p>
            </div>

            <nav aria-label="Type of change" className="mb-8 flex flex-wrap gap-2">
                {['All', ...KINDS].map((kind) => {
                    const active = kind === (selected ?? 'All');
                    return (
                        <Link
                            key={kind}
                            href={
                                kind === 'All' ? '/changelog' : (
                                    `/changelog?show=${kind.toLowerCase()}`
                                )
                            }
                            prefetch={false}
                            scroll={false}
                            aria-current={active ? 'true' : undefined}
                            data-umami-event={`changelog-show-${kind.toLowerCase()}`}
                            className={`flex min-h-11 items-center border px-4 font-semibold ${
                                active ?
                                    'border-primary bg-primary text-surface-0'
                                :   'border-ghost hover:border-primary hover:text-primary'
                            }`}
                        >
                            {kind}
                        </Link>
                    );
                })}
            </nav>

            {[...months].map(([month, list], i) => (
                <details key={month} open={i < OPEN_MONTHS} className="group mb-4">
                    <summary
                        data-umami-event="changelog-month"
                        className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-4 bg-surface-2 px-4 py-2 hover:text-primary [&::-webkit-details-marker]:hidden"
                    >
                        <h2 className="text-h3 normal-case">{month}</h2>
                        <span className="text-small">
                            {KINDS.filter((kind) => count(list, kind))
                                .map(
                                    (kind) =>
                                        `${count(list, kind)} ${kind.toLowerCase()}`,
                                )
                                .join(', ')}
                        </span>
                        <span
                            aria-hidden="true"
                            className="ml-auto font-mono text-h3 text-primary"
                        >
                            <span className="group-open:hidden">+</span>
                            <span className="hidden group-open:inline">−</span>
                        </span>
                    </summary>
                    <div className="px-4 [&>article:first-child]:border-t-0">
                        {list.map((release) => (
                            <Release key={release.version} {...release} />
                        ))}
                    </div>
                </details>
            ))}

            <p className="mt-8 text-small">
                Versions without a visible change are not in this list. The notes for
                developers are in the{' '}
                <a
                    href="https://github.com/elfensky/helldivers.bot/blob/main/CHANGELOG.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-umami-event="changelog-github"
                    className="text-primary underline"
                >
                    full changelog on GitHub
                </a>
                .
            </p>
        </div>
    );
}
