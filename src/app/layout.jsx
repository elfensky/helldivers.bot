import './layout.css';
//nextjs
import Script from 'next/script';
import { headers } from 'next/headers';
import { Space_Grotesk, Inter, Space_Mono, Noto_Sans_Symbols_2 } from 'next/font/google';
//components
import Header from '@/shared/components/Header/Header';
import Footer from '@/shared/components/Footer/Footer';
import BottomNav from '@/shared/components/BottomNav/BottomNav';
import PreferenceTracker from '@/shared/components/PreferenceTracker';
import ServiceWorkerRegister from '@/shared/components/ServiceWorkerRegister';
import LiveDataProvider from '@/shared/providers/LiveDataProvider';
import MinistryProvider from '@/features/ministry/MinistryProvider';
import MinistryTriggerWidget from '@/features/admin/MinistryTriggerWidget';
//data
import { SITE_URL } from '@/config/site.mjs';
import { auth } from '@/auth';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import { getLiveCampaign } from '@/db/queries/getLiveCampaign.mjs';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';
import { getWarTone } from '@/features/ministry/warTone.mjs';
import { ROLE } from '@/shared/enums/roles.mjs';
import { SPLASH_SCREENS, splashPath } from './splashScreens.mjs';

const spaceGrotesk = Space_Grotesk({
    subsets: ['latin'],
    variable: '--font-space-grotesk',
    display: 'swap',
});

const inter = Inter({
    subsets: ['latin'],
    variable: '--font-inter',
    display: 'swap',
});

// Space Mono is not a variable-weight face (unlike the two above), so the
// weights it ships in must be enumerated explicitly.
const spaceMono = Space_Mono({
    subsets: ['latin'],
    weight: ['400', '700'],
    variable: '--font-space-mono',
    display: 'swap',
});

// The Cyberstan glitch glyphs (sextant blocks, U+1FB00–1FB3B; SIL OFL 1.1).
// Not preloaded: the glitch is a rare easter egg, so the file loads on first use.
const glyphs = Noto_Sans_Symbols_2({
    subsets: ['symbols'],
    weight: '400',
    variable: '--font-glyphs',
    display: 'swap',
    preload: false,
});

export const dynamic = 'force-dynamic';

export const viewport = {
    themeColor: '#1c1b1b',
};

export const metadata = {
    metadataBase: new URL(SITE_URL),
    title: 'Helldivers Bot - Live war dashboard for the original Helldivers',
    description:
        'Live Helldivers 1 war dashboard showing campaign progress, faction stats, active events, and an interactive galaxy map.',
    manifest: '/site.webmanifest',
    appleWebApp: {
        capable: true,
        statusBarStyle: 'black-translucent',
        title: 'Hellbot',
    },
    // Next.js writes only `mobile-web-app-capable`. Without the tag of Apple, iOS shows no start screen.
    other: { 'apple-mobile-web-app-capable': 'yes' },
    alternates: {
        canonical: '/',
    },
    openGraph: {
        type: 'website',
        url: '/',
    },
    twitter: {
        card: 'summary_large_image',
    },
};

export default async function RootLayout({ children }) {
    const nonce = (await headers()).get('x-nonce') ?? undefined;
    const isProduction = process.env.NODE_ENV === 'production';

    // Fetch campaign data for LiveDataProvider — failure yields null,
    // handled gracefully by useLiveData's fallback chain.
    const { data } = await tryCatch(getLiveCampaign());
    const initialMapState = data ? computeLiveMapState(data) : null;
    const warTone = await getWarTone();

    // Session lookup gates the floating Ministry-trigger widget to admins.
    // Auth-disabled deploys (BETTER_AUTH_SECRET unset) export `auth === null`
    // so the optional chain bypasses the cookie read entirely.
    const session = auth ? await auth.api.getSession({ headers: await headers() }) : null;
    // `role` is a custom BetterAuth additionalField (and a real DB column) not
    // reflected in the inferred session-user type — see auth.js / prisma schema.
    const sessionUser = /** @type {{ role?: string } | undefined} */ (session?.user);
    const isAdmin = sessionUser?.role === ROLE.ADMIN;

    return (
        <html
            dir="ltr"
            lang="en"
            className={`${spaceGrotesk.variable} ${inter.variable} ${spaceMono.variable} ${glyphs.variable}`}
        >
            <head>
                {SPLASH_SCREENS.map((screen) => (
                    <link
                        key={splashPath(screen)}
                        rel="apple-touch-startup-image"
                        href={splashPath(screen)}
                        media={`(device-width: ${screen[0]}px) and (device-height: ${screen[1]}px) and (-webkit-device-pixel-ratio: ${screen[2]}) and (orientation: portrait)`}
                    />
                ))}
            </head>
            <body id="body" className="flex min-h-screen min-w-full flex-col antialiased">
                <script
                    nonce={nonce}
                    type="application/ld+json"
                    suppressHydrationWarning
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
                />

                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:px-4 focus:py-2 focus:text-surface-0"
                >
                    Skip to content
                </a>
                <div
                    className="fixed inset-0 z-[999] flex items-center justify-center bg-surface-0 p-4 text-center text-body text-text-muted min-[200px]:hidden"
                    role="alert"
                >
                    <p className="m-0">Please use a larger screen to view this site.</p>
                </div>
                <LiveDataProvider
                    initialData={data ?? null}
                    initialMapState={initialMapState}
                    initialNow={Math.floor(Date.now() / 1000)}
                >
                    <MinistryProvider warTone={warTone}>
                        <PreferenceTracker />
                        <Header />
                        <main
                            id="main"
                            className="flex min-h-screen w-full flex-col pt-[50px] pb-[48px] sm:pt-[80px] md:pb-0"
                        >
                            {children}
                        </main>
                        <Footer />
                        <BottomNav />
                        <MinistryTriggerWidget isAdmin={isAdmin} />
                    </MinistryProvider>
                </LiveDataProvider>
                <ServiceWorkerRegister />
                {/* The loader adds /stats.js only without GPC or DNT. Never point
                    this tag at /stats.js: next/script preloads its src in the HTML.
                    No session replay: the recorder needs consent (analytics
                    standard, Tier 2), and there is no consent UI yet (#617). */}
                {isProduction && process.env.UMAMI_SITE_ID ?
                    <Script
                        nonce={nonce}
                        src="/js/analytics-loader.js"
                        data-website-id={process.env.UMAMI_SITE_ID}
                        strategy="afterInteractive"
                    />
                :   null}
            </body>
        </html>
    );
}

const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite', // '@type': ['WebSite', 'WebApplication', 'VideoGame']
    applicationCategory: ['GameUtility', 'GameInformation', 'Entertainment'],
    url: SITE_URL,

    name: 'Helldivers Bot',
    // author: 'Andrei Lavrenov',
    author: {
        '@type': 'Person',
        name: 'Andrei Lavrenov',
        url: 'https://lav.ren',
    },
    description:
        'A website that provides dedicated real-time in-game status updates for the original Helldivers videogame.',

    // only possible for specific @types
    // aggregateRating: {
    //     '@type': 'AggregateRating',
    //     ratingValue: 5.0,
    //     ratingCount: 3,
    // },

    offers: {
        '@type': 'Offer',
        price: 0.0,
        priceCurrency: 'EUR',
        // availability: 'http://schema.org/InStock',
        // url: 'https://helldivers.bot/campaign',
    },

    image: `${SITE_URL}/opengraph-image`,

    mainEntity: [
        {
            '@type': 'VideoGame',
            name: 'Helldivers',
            url: SITE_URL,
            gamePlatform: 'PC, PlayStation',
            applicationCategory: 'Action, Shooter',
            description:
                'Helldivers is a top-down cooperative shooter game where players fight to protect Super Earth from Xeno threats.',
            publisher: {
                '@type': 'Organization',
                name: 'Arrowhead Game Studios',
                url: 'https://arrowheadgamestudios.com',
            },
        },
        {
            '@type': 'SoftwareApplication',
            name: 'Helldivers 1 Bot',
            applicationCategory: 'Discord Bot, Chat bot',
            operatingSystem: 'Discord',
            description:
                'A Discord bot that provides updates about in-game events and statistics.',
            softwareVersion: '1.0.0',
            creator: {
                '@type': 'Person',
                name: 'Andrei Lavrenov',
                url: 'https://lav.ren',
            },
            offers: {
                '@type': 'Offer',
                price: '0.00',
                priceCurrency: 'EUR',
            },
        },
        {
            '@type': 'WebAPI',
            name: 'Helldivers 1 API',
            url: `${SITE_URL}/api`,
            description:
                'An API providing access to Helldivers campaign status and statistics. Written in JavaScript and powered by Next.js.',
            documentation: `${SITE_URL}/docs`,
            provider: {
                '@type': 'Person',
                name: 'Andrei Lavrenov',
                url: 'https://lav.ren',
            },
        },
    ],
};
