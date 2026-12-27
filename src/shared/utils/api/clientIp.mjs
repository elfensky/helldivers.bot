/**
 * Client IP for rate limiting, from `CF-Connecting-IP`. That header is trusted
 * because Cloudflare sets it and both stacks in `deploy/` are reachable only
 * through their Cloudflare Tunnel (no published ports). Check this again before
 * the app gets another ingress: there, a client could write it.
 *
 * Without it (local dev, a deploy without Cloudflare) the first
 * `X-Forwarded-For` hop, then `X-Real-IP`, then a constant so a missing header
 * buckets together rather than throwing. The client can write these headers:
 * Cloudflare appends to a client's `X-Forwarded-For` instead of replacing it.
 *
 * @param {Request} request - The incoming request.
 * @returns {string} the caller IP, or `'unknown'`.
 */
export function getClientIp(request) {
    const cloudflare = request.headers.get('cf-connecting-ip');
    if (cloudflare) return cloudflare;
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return request.headers.get('x-real-ip') ?? 'unknown';
}
