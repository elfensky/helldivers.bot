// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach } from 'vitest';

const init = vi.fn();
vi.mock('@sentry/nextjs', () => ({ init, captureRouterTransitionStart: vi.fn() }));

// The v10 default from sentry-javascript MIGRATION.md ("If you want to keep the
// v10 default behavior"), plus stackFrameVariables off. Written out here, not
// imported, so a change to the shared block fails this test.
const DENY = { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] };
const EXPECTED = {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: DENY, response: DENY },
    httpBodies: [],
    urlQueryParams: DENY,
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    graphQL: { document: false, variables: false },
    stackFrameVariables: false,
};

describe('Sentry dataCollection (privacy notice § 15.6)', () => {
    beforeEach(() => {
        init.mockClear();
        vi.resetModules();
    });

    test('server config sends no user info, cookies, bodies or query data', async () => {
        await import('../../../sentry.server.config.js');
        expect(init).toHaveBeenCalledOnce();
        expect(init.mock.calls[0][0].dataCollection).toEqual(EXPECTED);
    });

    test('client config sends no user info, cookies, bodies or query data', async () => {
        await import('@/instrumentation-client.js');
        expect(init).toHaveBeenCalledOnce();
        expect(init.mock.calls[0][0].dataCollection).toEqual(EXPECTED);
    });
});
