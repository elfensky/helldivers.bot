import { GET } from './route';

vi.mock('next/server', () => ({ after: vi.fn() }));

test('the file is public, and a tool can call each endpoint with it', async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');

    const spec = await response.json();
    expect(spec.servers).toEqual([{ url: expect.stringMatching(/^https?:\/\//) }]);
    const operations = Object.entries(spec.paths).flatMap(([path, methods]) =>
        Object.values(methods).map(({ security }) => [path, security ?? spec.security]),
    );
    // Only the deprecated campaign endpoint works without a key.
    for (const [path, security] of operations) {
        expect([path, security]).toEqual([
            path,
            path === '/api/h1/campaign' ? [] : [{ apiKey: [] }],
        ]);
    }
});
