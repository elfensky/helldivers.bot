// Header and query names that carry an IP address or a user (the v10 deny list).
const SENTRY_DENY = { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] };

/**
 * What the Sentry SDK may send to GlitchTip, shared by the server and client
 * `Sentry.init` calls. Sentry 11 collects user info (IP address), cookies,
 * headers and HTTP bodies unless this block turns them off. This is the v10
 * default from sentry-javascript MIGRATION.md, plus no local variables in stack
 * frames. The privacy notice (§ 15.6, #704) promises error reports without this
 * data, so add no category back without a notice change.
 * @type {import('@sentry/nextjs').BrowserOptions['dataCollection']}
 */
export const SENTRY_DATA_COLLECTION = {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: SENTRY_DENY, response: SENTRY_DENY },
    httpBodies: [],
    urlQueryParams: SENTRY_DENY,
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    graphQL: { document: false, variables: false },
    stackFrameVariables: false,
};
