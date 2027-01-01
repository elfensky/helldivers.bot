import Link from 'next/link';
import Hijackable from '@/features/ministry/Hijackable';
import AnalyticsOptOut from '@/shared/components/AnalyticsOptOut';

export const metadata = {
    title: 'Civic Compliance Protocols',
    description:
        'Terms of service, data protocols, and tracking rations — approved by Super Earth High Command.',
};

function SectionDivider() {
    return <hr className="my-8 border-ghost sm:my-12" />;
}

export default function LegalPage() {
    return (
        <div className="gutters py-8 *:mx-auto *:max-w-3xl sm:py-12">
            <header className="mb-8 sm:mb-12">
                <Hijackable
                    as="h1"
                    category="heading"
                    text="Civic Compliance Protocols"
                    className="font-display text-h1 text-text uppercase"
                />
                <p className="mt-2 text-small text-text-muted">
                    Approved for citizen consumption by Super Earth High Command
                </p>
                <p className="mt-1 text-small text-text-muted italic">
                    Last updated: January 2027
                </p>
            </header>

            {/* ── TERMS OF USE ──────────────────────────────── */}
            <section id="terms" className="scroll-mt-20">
                <Hijackable
                    as="h2"
                    category="heading"
                    text="Citizen Service Agreement"
                    className="font-display text-h2 text-primary uppercase"
                />
                <p className="mt-1 text-small text-text-muted italic">
                    Directive SE-7734 · Effective upon access · Ministry of Truth
                </p>

                <div className="mt-6 flex flex-col gap-4 text-body text-text">
                    <p>
                        By accessing this Ministry of Truth broadcast terminal, you hereby
                        affirm your status as a loyal citizen of Super Earth and agree to
                        the following terms of continued access. Failure to comply may
                        result in reclassification of your citizenship status.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Nature of This Broadcast
                    </h3>
                    <p>
                        This terminal is an independent, non-commercial fan project
                        operated by SRL DRUNIK, the one-person company of Andrei Lavrenov.
                        It is not affiliated with, endorsed by, or connected to Arrowhead
                        Game Studios or Sony Interactive Entertainment. All game data is
                        sourced from the official Helldivers 1 API and rebroadcast for
                        informational purposes.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        No Guarantee of Service
                    </h3>
                    <p>
                        This broadcast is provided &ldquo;as is&rdquo; with no warranties
                        of any kind. Super Earth High Command cannot guarantee
                        uninterrupted service, data accuracy, or uptime. Campaign
                        intelligence may lag behind the official feed. Service may be
                        suspended at any time without notice.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Intellectual Property
                    </h3>
                    <p>
                        Helldivers, Super Earth, and all related names, logos, and imagery
                        are the property of Arrowhead Game Studios AB. This terminal uses
                        these elements under fair use as a non-commercial fan work. The
                        source code of this terminal is open and available on{' '}
                        <a
                            href="https://github.com/elfensky/helldivers.bot"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                        >
                            GitHub
                        </a>
                        .
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        API Access Protocols
                    </h3>
                    <p>
                        Authenticated citizens may access this terminal&apos;s API for
                        personal and non-commercial use. Commercial resale or
                        redistribution of intelligence data is prohibited. Rate limits are
                        enforced. Abuse of API access will result in immediate revocation
                        of credentials.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Citizen Accounts
                    </h3>
                    <p>
                        Registration is facilitated through Discord, GitHub or Google
                        authentication. Accounts may be suspended or terminated for abuse.
                        Citizens may delete their account at any time from the{' '}
                        <Link
                            href="/profile"
                            prefetch={false}
                            className="text-primary hover:underline"
                        >
                            profile page
                        </Link>
                        .
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Amendments to This Directive
                    </h3>
                    <p>
                        High Command reserves the right to update these terms at any time.
                        Continued access to this terminal constitutes acceptance of any
                        modifications. The &ldquo;last updated&rdquo; date at the top of
                        this document will reflect the most recent revision.
                    </p>
                </div>
            </section>

            <SectionDivider />

            {/* ── PRIVACY POLICY ────────────────────────────── */}
            <section id="privacy" className="scroll-mt-20">
                <Hijackable
                    as="h2"
                    category="heading"
                    text="Bureau of Intelligence Data Protocols"
                    className="font-display text-h2 text-primary uppercase"
                />
                <p className="mt-1 text-small text-text-muted italic">
                    Classification: PUBLIC · Clearance: CITIZEN · Bureau of Digital
                    Intelligence
                </p>

                <div className="mt-6 flex flex-col gap-4 text-body text-text">
                    <p>
                        The Ministry of Truth operates a surveillance-free intelligence
                        network. Unlike certain hostile civilizations, Super Earth
                        respects the digital autonomy of its citizens. All monitoring
                        infrastructure is self-hosted on Ministry-controlled servers. No
                        intelligence is sold, traded, or given to advertising networks or
                        data brokers. Hetzner Online GmbH hosts the servers of this site
                        in Germany. Cloudflare delivers its pages and receives your IP
                        address for that. Any other third party receives data only for a
                        function that you use yourself: signing in, a Gravatar picture,
                        push alerts, Discord announcements or Discord direct messages.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Operational Analytics
                    </h3>
                    <p>
                        This terminal employs a self-hosted analytics system (Umami) to
                        monitor operational efficiency. It sets no cookies, and its only
                        storage in your browser is the opt-out flag described under
                        Citizen Rights — sessions are identified by a one-way hash of your
                        IP address, browser user-agent, and hostname, which cannot be
                        reversed and is never reused on another site. Recorded: pages
                        visited, referrer, browser, operating system, device type, screen
                        size, language, approximate location (country, region, city) and
                        loading performance (Core Web Vitals — LCP, FCP, CLS, INP, TTFB).
                        Your IP address is processed to produce the hash and resolve that
                        location. Stated plainly rather than marketed: an IP address is
                        personal data under the GDPR and a hash derived from one is
                        pseudonymous, not anonymous. The lawful basis is legitimate
                        interest (Article 6(1)(f)). Analytics run in production only.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Authenticated Citizen Analytics
                    </h3>
                    <p>
                        When you are logged in, your internal citizen ID and
                        authentication provider (Discord, GitHub or Google) are linked to
                        your analytics session. This allows the Ministry to understand how
                        authenticated citizens use the terminal. This data is used for
                        internal operational analysis only and is never shared externally.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Session Recording Protocols
                    </h3>
                    <p>
                        Session replay is off. The terminal does not load the session
                        recorder for any citizen, so it creates no session recordings and
                        collects no click or scroll heatmaps. Recordings made before
                        replay was switched off fall under Data Retention Protocols below.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Authentication Intelligence
                    </h3>
                    <p>
                        Signing in via Discord, GitHub or Google provides this terminal
                        with your name or username, your email address, the address of
                        your profile picture, your account ID at that provider and sign-in
                        tokens. This data is stored in a Ministry-controlled database. It
                        is used to sign you in and to show your profile. The lawful basis
                        is the service you request (Article 6(1)(b)). The IP address and
                        browser of each session are stored to protect your account
                        (legitimate interest, Article 6(1)(f)). Your session is maintained
                        via a secure, HttpOnly cookie. You may unlink authentication
                        providers or delete your account entirely from the{' '}
                        <Link
                            href="/profile"
                            prefetch={false}
                            className="text-primary hover:underline"
                        >
                            profile page
                        </Link>
                        .
                    </p>
                    <p>
                        The terminal shows the picture of your sign-in provider, or your
                        initials if there is none. On the profile page you can switch on
                        your Gravatar picture. The server then sends a hash of your email
                        address to Gravatar (Automattic Inc., United States) to fetch it;
                        your browser does not contact Gravatar. The EU-U.S. Data Privacy
                        Framework does not cover Gravatar, so the switch is off until you
                        turn it on, and you can turn it off at any time.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Stability Monitoring
                    </h3>
                    <p>
                        A self-hosted error tracking system (GlitchTip) collects crash
                        reports when the terminal malfunctions. These reports may include
                        device information and browser user-agent. They do not include
                        your IP address, cookies, or the content of your requests. This
                        data is used solely to diagnose and repair technical failures.
                        Session tracking is disabled.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Push Alert Subscriptions
                    </h3>
                    <p>
                        When you enable push notifications, your browser&apos;s
                        subscription endpoint is stored in the database to deliver game
                        event alerts. This subscription is deleted immediately when you
                        disable notifications. It is used for no other purpose.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Discord Announcements
                    </h3>
                    <p>
                        If you connect a Discord channel on the profile page, the terminal
                        stores the server ID, the channel ID, the webhook credentials that
                        Discord issues for that channel, a label (at first the name of the
                        server, if Discord gives it, else the name of the webhook or
                        “Hellbot”; you can change it), your alert choices and, if you
                        select a ping, the ID of the role or of your Discord account. It
                        uses them only to post war news, and the test messages you send,
                        in the channel you selected. The lawful basis is the service you
                        request (Article 6(1)(b)). The messages, with the ID to ping, go
                        to Discord (Discord Inc., United States). Discord states that it
                        complies with the EU-U.S. Data Privacy Framework, for which the
                        European Commission has an adequacy decision.
                    </p>
                    <p>
                        Hellbot joins your server as a member without permissions. It
                        reads the names of the roles, to show them on your profile page.
                        The terminal does not store these names.
                    </p>
                    <p>
                        To end the connection, press Stop news in this channel on the
                        Discord page of your profile, delete the webhook in Discord, or
                        delete your account. If another citizen connects the same channel,
                        the connection passes to them without the ID of a person to ping.
                        Hellbot stays in the server until you remove it there.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Discord Direct Messages
                    </h3>
                    <p>
                        If you switch on direct messages from Hellbot, the terminal stores
                        your Discord user ID, the ID of your conversation with Hellbot,
                        your alert choices, the number of the last finished war it has
                        handled for you and the date of the connection. It can also store
                        the date on which Discord refused a message to you. It stores no
                        Discord token for these messages, and of the profile that Discord
                        returns it keeps only the ID. It uses this data only for the war
                        news you choose, a first message that confirms the connection, and
                        the test messages you request. The lawful basis is the service you
                        request (Article 6(1)(b)). The messages and both IDs go to Discord
                        (Discord Inc., United States). Discord states that it complies
                        with the EU-U.S. Data Privacy Framework, for which the European
                        Commission has an adequacy decision.
                    </p>
                    <p>
                        To stop the messages, press Stop messages to me on the Discord
                        page of your profile, or delete your account. Hellbot stays on
                        your Discord account until you remove it there: User Settings,
                        Connected Apps, helldivers.bot. If you only remove or block
                        Hellbot there, the terminal learns this when Discord refuses its
                        next message, and then deletes the connection. Download my data on
                        the profile page gives you a file with all of this data.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Data Retention Protocols
                    </h3>
                    <p>
                        Account data persists while your account exists. When a session
                        ends, its IP address and browser are kept for 90 days to protect
                        your account, then deleted. Analytics data, including session
                        recordings, is retained until deleted by the operator; no
                        automatic expiry is configured. Error reports are retained per
                        standard stability monitoring practices. Push notification
                        subscriptions are deleted on unsubscribe. The connection of a
                        Discord channel is deleted when you remove it, or when Discord
                        answers a message with the report that its webhook no longer
                        exists. A connection for direct messages is deleted when you stop
                        the messages, when you delete your account, when someone connects
                        the same Discord account from another account here, and when
                        Discord refuses a message to you. If messages to many players fail
                        at the same time, the fault can be ours: the terminal then keeps
                        the connection and notes the date. It deletes the connection when
                        Discord refuses a message to you again more than a day later.
                        While Discord blocks all messages from Hellbot, a refusal does not
                        count.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Citizen Rights
                    </h3>
                    <p>
                        You may delete your account from the profile page at any time.
                        This triggers a cascading deletion of all associated data. You may
                        disable push notifications at any time. Analytics data cannot be
                        traced back to you without an authenticated session. Under the
                        GDPR you may also request access to data concerning you, its
                        correction, its erasure, a limit on its use, or a copy that you
                        can take elsewhere, or object to its use. You may complain to the
                        data protection authority of your country. The switch below stops
                        analytics collection in this browser only, until you clear its
                        site data, and does not carry over to other browsers or devices.
                        For a request that does not depend on your browser, contact the
                        operator through the routes below.
                    </p>
                    <AnalyticsOptOut />

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Contact the Operator
                    </h3>
                    <p>
                        The controller of your data is SRL DRUNIK, Chaussée de Tirlemont
                        513, 1370 Jodoigne, Belgium, enterprise number 1026.002.256.
                        Andrei Lavrenov is its sole shareholder and director. For a
                        privacy question or request, write to{' '}
                        <a
                            href="mailto:privacy@drunik.be"
                            data-umami-event="legal-privacy-email"
                            className="text-primary hover:underline"
                        >
                            privacy@drunik.be
                        </a>
                        . You get an answer within one month. The{' '}
                        <a
                            href="https://drunik.be/privacy/helldivers-bot"
                            target="_blank"
                            rel="noopener noreferrer"
                            data-umami-event="legal-drunik-notice"
                            className="text-primary hover:underline"
                        >
                            DRUNIK privacy notice for helldivers.bot
                        </a>{' '}
                        also covers server logs, security alerts and backups.
                    </p>
                    <p>
                        Other inquiries may be directed through{' '}
                        <a
                            href="https://github.com/elfensky/helldivers.bot"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                        >
                            GitHub
                        </a>{' '}
                        or the operator&apos;s{' '}
                        <a
                            href="https://lav.ren"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                        >
                            portfolio
                        </a>
                        .
                    </p>
                </div>
            </section>

            <SectionDivider />

            {/* ── COOKIES ───────────────────────────────────── */}
            <section id="cookies" className="scroll-mt-20">
                <Hijackable
                    as="h2"
                    category="heading"
                    text="Automated Tracking Rations"
                    className="font-display text-h2 text-primary uppercase"
                />
                <p className="mt-1 text-small text-text-muted italic">
                    Technical Bulletin TB-0042 · Department of Digital Logistics
                </p>

                <div className="mt-6 flex flex-col gap-4 text-body text-text">
                    <p>
                        Unlike certain hostile alien civilizations, Super Earth respects
                        the digital autonomy of its citizens. This terminal deploys
                        minimal tracking mechanisms — only what is strictly necessary for
                        operation.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Cookie Inventory
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-small">
                            <thead>
                                <tr className="border-b border-ghost text-left text-text-muted">
                                    <th className="pr-4 pb-2 font-mono font-normal">
                                        Designation
                                    </th>
                                    <th className="pr-4 pb-2 font-mono font-normal">
                                        Classification
                                    </th>
                                    <th className="pr-4 pb-2 font-mono font-normal">
                                        Purpose
                                    </th>
                                    <th className="pb-2 font-mono font-normal">
                                        Duration
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-ghost/50">
                                    <td className="py-2 pr-4 font-mono text-primary">
                                        better-auth.session_token
                                    </td>
                                    <td className="py-2 pr-4">HttpOnly, Secure</td>
                                    <td className="py-2 pr-4">
                                        Maintains your authenticated session
                                    </td>
                                    <td className="py-2">Until expiry or logout</td>
                                </tr>
                                <tr className="border-b border-ghost/50">
                                    <td className="py-2 pr-4 font-mono text-primary">
                                        discord_oauth_state
                                    </td>
                                    <td className="py-2 pr-4">HttpOnly, Secure</td>
                                    <td className="py-2 pr-4">
                                        Confirms that you started the connection of a
                                        Discord channel or of direct messages
                                    </td>
                                    <td className="py-2">10 minutes at most</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p className="text-small text-text-muted">
                        The first cookie is set only when you sign in, the second only
                        when you connect a Discord channel or direct messages. Both are
                        strictly necessary for what you asked for and require no consent.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Local Storage Requisitions
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-small">
                            <thead>
                                <tr className="border-b border-ghost text-left text-text-muted">
                                    <th className="pr-4 pb-2 font-mono font-normal">
                                        Designation
                                    </th>
                                    <th className="pb-2 font-mono font-normal">
                                        Purpose
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-ghost/50">
                                    <td className="py-2 pr-4 font-mono text-primary">
                                        hd1-live-cache-v2
                                    </td>
                                    <td className="py-2">
                                        Stores last campaign data for offline/PWA
                                        fallback. Its age tells this terminal that you
                                        were here before, so that it can offer the app.
                                    </td>
                                </tr>
                                <tr className="border-b border-ghost/50">
                                    <td className="py-2 pr-4 font-mono text-primary">
                                        install-prompt
                                    </td>
                                    <td className="py-2">
                                        Records your answer to the offer to install the
                                        app. It hides the offer for 14 days, or until you
                                        clear your browser data. Set only when you answer
                                        or dismiss the offer.
                                    </td>
                                </tr>
                                <tr className="border-b border-ghost/50">
                                    <td className="py-2 pr-4 font-mono text-primary">
                                        umami.disabled
                                    </td>
                                    <td className="py-2">
                                        Records your analytics opt-out. Set only when you
                                        press the transponder switch under Citizen Rights;
                                        removed when you re-enable analytics.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        What This Terminal Does Not Deploy
                    </h3>
                    <ul className="list-inside list-disc text-text-muted">
                        <li>No tracking cookies</li>
                        <li>No third-party cookies</li>
                        <li>No advertising cookies</li>
                        <li>No browser fingerprinting</li>
                    </ul>
                    <p>
                        The operational analytics system (Umami) sets no cookies. Its only
                        browser storage is the opt-out flag listed above.
                    </p>

                    <h3 className="text-h3 font-bold text-text uppercase">
                        Citizen Override Controls
                    </h3>
                    <p>
                        You may clear cookies and local storage from your browser at any
                        time. Clearing the session cookie will log you out. Clearing local
                        storage removes the offline campaign cache — it will repopulate
                        automatically on your next visit. It also removes the analytics
                        opt-out, so analytics resume until you press the switch again, and
                        your answer to the offer to install the app.
                    </p>
                </div>
            </section>

            <SectionDivider />

            <footer className="text-center">
                <p className="text-small text-text-muted italic">
                    This document has been reviewed and approved by the Ministry of Truth.
                    <br />
                    For Managed Democracy. For Super Earth.
                </p>
                <Link
                    href="/"
                    prefetch={false}
                    className="mt-4 inline-block cursor-pointer border border-primary px-3 py-1.5 font-body text-small font-bold tracking-[0.02em] text-primary uppercase hover:bg-primary hover:text-surface-0"
                >
                    Resume approved broadcast
                </Link>
            </footer>
        </div>
    );
}
