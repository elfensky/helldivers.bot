//db
import { SITE_URL } from '@/config/site.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { getCampaign } from '@/db/queries/getCampaign.mjs';
import { getCampaignOrSeed } from '@/db/queries/getCampaignOrSeed.mjs';
import { getSeasonTelemetryTotals } from '@/db/queries/getSeasonTelemetryTotals.mjs';
import { seasonRecord } from '@/shared/utils/game/seasonRecord.mjs';
import { buildWarNarrative } from '@/features/archives/buildWarNarrative.mjs';
//auth
import { auth } from '@/auth';
import { headers as nextHeaders, cookies } from 'next/headers';
//enums
import { ROLE } from '@/shared/enums/roles.mjs';
//components
import JsonLd from '@/shared/components/JsonLd';
import ArchivesClient from '@/features/archives/ArchivesClient';
import { FACTION_KEY, validateFaction } from '@/shared/preferences/faction.mjs';
import {
    SORT_ORDER_KEY,
    validateSortOrder,
    CASCADE_SORT_ORDER_KEY,
    validateCascadeSortOrder,
} from '@/shared/preferences/sortOrder.mjs';

// Force dynamic rendering - skip build-time evaluation (requires database)
export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Archives | Helldivers Bot — campaign records approved by High Command',
    description:
        'Browse the official Super Earth archives. All campaign records have been verified and approved by High Command. Any resemblance to defeat is purely clerical error.',
    alternates: { canonical: '/archives' },
    openGraph: { url: '/archives' },
};

export default async function WarHistoryPage({ searchParams }) {
    const params = await searchParams;
    const seasonParam = params?.season ? parseInt(params.season, 10) : null;

    // Get the active season to derive the selector range
    const { data: activeCampaign, error: activeError } = await tryCatch(getCampaign());

    if (activeError !== null || !activeCampaign) {
        console.error('getCampaign (active) failed:', activeError);
        return (
            <div className="gutters flex min-h-full w-full flex-col items-center justify-center py-12">
                Unable to load campaign data. Please try again later.
            </div>
        );
    }

    const activeSeason = activeCampaign.season;
    // All past seasons in descending order
    const seasons = Array.from(
        { length: activeSeason - 1 },
        (_, i) => activeSeason - 1 - i,
    );

    // Default to the most recent completed season if no season param
    const resolvedSeason = seasonParam ?? seasons[0] ?? null;

    // Read the requested season, seeding from the official API on a miss —
    // the same resolver /api/h1/campaign uses, so the two paths can't drift.
    const result = await getCampaignOrSeed(resolvedSeason);

    if (!result.ok) {
        if (result.reason === 'not_found') {
            return (
                <div className="gutters flex min-h-full w-full flex-col items-center justify-center py-12">
                    No data available for season {resolvedSeason}.
                </div>
            );
        }
        console.error(`getCampaignOrSeed failed (${result.stage}):`, result.error);
        return (
            <div className="gutters flex min-h-full w-full flex-col items-center justify-center py-12">
                Unable to load campaign data. Please try again later.
            </div>
        );
    }

    if (!result.data) {
        return (
            <div className="gutters flex min-h-full w-full flex-col items-center justify-center py-12">
                No data available for season {resolvedSeason}.
            </div>
        );
    }

    const { events, snapshots, ...record } = seasonRecord(result.data, {
        isCurrent: result.data.season === activeSeason,
    });
    const data = { ...result.data, events, snapshots };
    const currentSeason = data.season;

    // War Narrative is computed server-side so getCampaign stays untouched and
    // no narrative logic ships to the client. Telemetry is archives-only and
    // null for pre-telemetry seasons.
    const { data: telemetry, error: telemetryError } = await tryCatch(
        getSeasonTelemetryTotals(resolvedSeason),
    );
    if (telemetryError) console.error('getSeasonTelemetryTotals failed:', telemetryError);
    const narrativeBeats = buildWarNarrative(data, telemetry ?? null, record);

    // Admin-gated controls (e.g. RefreshSeasonButton) require a session check.
    // When auth is disabled (no BETTER_AUTH_SECRET), `auth` is null and isAdmin
    // stays false — the button is simply hidden.
    const session =
        auth ? await auth.api.getSession({ headers: await nextHeaders() }) : null;
    const isAdmin = session?.user?.role === ROLE.ADMIN;

    const c = await cookies();
    const initialFaction = validateFaction(c.get(FACTION_KEY)?.value);
    const initialSortOrder = validateSortOrder(c.get(SORT_ORDER_KEY)?.value);
    const initialCascadeSort = validateCascadeSortOrder(
        c.get(CASCADE_SORT_ORDER_KEY)?.value,
    );

    return (
        <div className="gutters flex flex-col gap-4 py-4">
            <h1 className="sr-only">War History</h1>
            <JsonLd data={archivesStructuredData} />
            <ArchivesClient
                data={data}
                record={record}
                narrativeBeats={narrativeBeats}
                seasons={seasons}
                currentSeason={currentSeason}
                isAdmin={isAdmin}
                initialFaction={initialFaction}
                initialSortOrder={initialSortOrder}
                initialCascadeSort={initialCascadeSort}
            />
        </div>
    );
}

const archivesStructuredData = [
    {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        applicationCategory: ['GameUtility', 'GameInformation', 'Entertainment'],
        url: `${SITE_URL}/archives`,
        name: 'Archives | Helldivers Bot',
        author: 'Andrei Lavrenov',
        description:
            'Browse the official Super Earth archives. All campaign records have been verified and approved by High Command.',
        operatingSystem: 'All',
        offers: {
            '@type': 'Offer',
            price: 0.0,
            priceCurrency: 'EUR',
        },
    },
    {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Archives',
                item: `${SITE_URL}/archives`,
            },
        ],
    },
];
