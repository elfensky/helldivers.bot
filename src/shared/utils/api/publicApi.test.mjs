import { z } from 'zod';
import db from '@/db/db';
import { publicGet, publicMethodNotAllowed } from '@/shared/utils/api/publicApi.mjs';

const KEY = { id: 'key-1', userId: 'user-1', enabled: true, user: { banned: false } };
const read = vi.fn(async () => ({ data: [1] }));
const find = vi.fn(async () => ({ version: 1, changing: false, read }));
const GET = publicGet({
    name: 'test',
    parameters: z.strictObject({
        war: z.string().regex(/^\d+$/, 'Use a number.').transform(Number),
        from: z.string().optional(),
    }),
    find,
});

const call = (query = '', headers = {}) =>
    GET(
        new Request(`http://localhost/api/h1/test/160${query}`, {
            headers: { Authorization: 'Bearer test-key', ...headers },
        }),
        { params: Promise.resolve({ war: '160' }) },
    );
const errorOf = async (response) => (await response.json()).error;

beforeEach(() => {
    db.ApiKey.findUnique.mockResolvedValue(KEY);
    db.$queryRaw.mockResolvedValue([{ count: 1 }]);
    find.mockImplementation(async () => ({ version: 1, changing: false, read }));
});

describe('publicGet', () => {
    test('gives the body of the endpoint, with the parameters of path and query', async () => {
        const response = await call('?from=2026');
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ data: [1] });
        expect(find).toHaveBeenCalledWith({ war: 160, from: '2026' });
        expect(response.headers.get('RateLimit-Remaining')).toBe('119');
        expect(response.headers.get('Vary')).toBe('Authorization');
        expect(response.headers.get('Server-Timing')).toMatch(/^total;dur=\d/);
    });

    test.each([
        [401, 'unauthorized', () => db.ApiKey.findUnique.mockResolvedValue(null)],
        [
            403,
            'forbidden',
            () => db.ApiKey.findUnique.mockResolvedValue({ ...KEY, enabled: false }),
        ],
        [
            503,
            'unavailable',
            () => db.ApiKey.findUnique.mockRejectedValue(new Error('down')),
        ],
        [429, 'rate_limited', () => db.$queryRaw.mockResolvedValue([{ count: 121 }])],
    ])('%i %s, and no data is read', async (status, code, arrange) => {
        arrange();
        const response = await call();
        expect(response.status).toBe(status);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(await errorOf(response)).toMatchObject({ code, parameter: null });
        expect(find).not.toHaveBeenCalled();
    });

    test('the limit counts for the key, not for the IP address', async () => {
        await call();
        expect(db.$queryRaw.mock.calls[0]).toContain('key-1');
    });

    test.each([
        ['?form=2026', 'form', 'This endpoint does not have this parameter.'],
        ['?from=1&from=2', 'from', 'Send this parameter once.'],
        ['?war=3', 'war', 'Send this parameter once.'],
    ])('400 for %s', async (query, parameter, message) => {
        const response = await call(query);
        expect(response.status).toBe(400);
        expect(await errorOf(response)).toEqual({
            code: 'invalid_parameter',
            parameter,
            message,
        });
    });

    test('400 with the message of the schema', async () => {
        const response = await GET(
            new Request('http://localhost/api/h1/test/x', {
                headers: { Authorization: 'Bearer test-key' },
            }),
            { params: Promise.resolve({ war: 'x' }) },
        );
        expect(await errorOf(response)).toMatchObject({
            parameter: 'war',
            message: 'Use a number.',
        });
    });

    test('404 when the endpoint finds nothing', async () => {
        find.mockResolvedValue(null);
        expect((await call()).status).toBe(404);
        find.mockResolvedValue({
            version: 1,
            changing: false,
            read: async () => undefined,
        });
        expect((await call()).status).toBe(404);
    });

    test.each([
        ['find', () => find.mockRejectedValue(new Error('secret detail'))],
        ['read', () => read.mockRejectedValueOnce(new Error('secret detail'))],
    ])('500 without the detail when %s fails', async (_name, arrange) => {
        arrange();
        const response = await call();
        expect(response.status).toBe(500);
        expect(JSON.stringify(await response.json())).not.toContain('secret');
    });

    test('the cache time depends on whether the data can change', async () => {
        expect((await call()).headers.get('Cache-Control')).toBe('private, max-age=3600');
        find.mockResolvedValue({ version: 1, changing: true, read });
        expect((await call()).headers.get('Cache-Control')).toBe('private, max-age=10');
    });

    test('304 without a read, also when a proxy made the ETag weak', async () => {
        const etag = (await call()).headers.get('ETag');
        read.mockClear();
        for (const sent of [etag, `W/${etag}`]) {
            const response = await call('', { 'If-None-Match': sent });
            expect(response.status).toBe(304);
        }
        expect(read).not.toHaveBeenCalled();
    });

    test('the ETag changes with the data and with the query', async () => {
        const first = (await call()).headers.get('ETag');
        expect((await call('?from=1')).headers.get('ETag')).not.toBe(first);
        find.mockResolvedValue({ version: 2, changing: false, read });
        expect((await call()).headers.get('ETag')).not.toBe(first);
    });
});

test('publicMethodNotAllowed', async () => {
    const response = publicMethodNotAllowed();
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD');
    expect(await errorOf(response)).toMatchObject({ code: 'method_not_allowed' });
});
