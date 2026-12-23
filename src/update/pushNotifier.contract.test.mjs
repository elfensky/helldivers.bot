import { generateKeyPairSync, createECDH } from 'node:crypto';
import https from 'node:https';
import { connect, createServer } from 'node:net';
import { expect, test, vi } from 'vitest';

vi.mock('@/db/db', () => ({ default: {} }));

// `pushNotifier.test.mjs` mocks web-push. This test uses the real module, so an update that
// changes its exports fails here and not in production.
test('the real web-push takes the VAPID keys and sends to the endpoint', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const { x, y } = publicKey.export({ format: 'jwk' });
    const point = Buffer.concat([
        Buffer.from([4]),
        Buffer.from(x, 'base64url'),
        Buffer.from(y, 'base64url'),
    ]);
    vi.stubEnv('VAPID_PUBLIC_KEY', point.toString('base64url'));
    vi.stubEnv('VAPID_PRIVATE_KEY', privateKey.export({ format: 'jwk' }).d);
    vi.stubEnv('VAPID_SUBJECT', 'mailto:test@example.com');
    const { ensureVapid, sendWithConcurrencyLimit } =
        await import('@/update/pushNotifier.mjs');
    expect(ensureVapid()).toBe(true);

    // A plain TCP server: a connection proves that web-push built and sent the request.
    let connections = 0;
    const server = createServer((socket) => {
        connections++;
        socket.destroy();
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(null)));
    const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
    // Only the known push services are allowed, so the connection goes to the local server here.
    const createConnection = vi
        .spyOn(https.Agent.prototype, 'createConnection')
        .mockImplementation(() => connect(port, '127.0.0.1'));

    await sendWithConcurrencyLimit(
        [
            {
                endpoint: 'https://fcm.googleapis.com/fcm/send/1',
                keys_p256dh: createECDH('prime256v1').generateKeys('base64url'),
                keys_auth: Buffer.alloc(16, 1).toString('base64url'),
            },
        ],
        '{}',
    );
    server.close();
    vi.unstubAllEnvs();
    expect(connections).toBe(1);
    expect(createConnection.mock.calls[0][0]).toMatchObject({
        host: 'fcm.googleapis.com',
    });
    createConnection.mockRestore();
});
