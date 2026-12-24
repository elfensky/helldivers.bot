/**
 * BetterAuth server configuration.
 *
 * Configures OAuth authentication with Discord, GitHub, and Google providers,
 * Prisma adapter for PostgreSQL, and a custom `role` field on User.
 *
 * Server-side session retrieval:
 *   const session = await auth.api.getSession({ headers: await headers() });
 *
 * @see {@link module:auth-client} for client-side auth utilities
 * @see the route handler at src/app/api/auth/[...all]/route.js
 * @module auth
 */
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import db from '@/db/db';
import { storeProviderPicture } from '@/features/account/providerPicture.mjs';
import { ROLE } from '@/shared/enums/roles.mjs';

export const auth =
    process.env.BETTER_AUTH_SECRET ?
        betterAuth({
            secret: process.env.BETTER_AUTH_SECRET,
            baseURL: process.env.BETTER_AUTH_URL,
            database: prismaAdapter(db, {
                provider: 'postgresql',
            }),
            account: {
                // Provider tokens are stored encrypted with the auth secret. The app never calls a
                // provider with a stored user token.
                encryptOAuthTokens: true,
                accountLinking: {
                    // No trustedProviders: the library then links a provider to an existing user
                    // on sign-in only when that provider reports the address as verified.
                    // allowDifferentEmails covers only the link that a signed-in user starts.
                    allowDifferentEmails: true,
                },
            },
            // Each provider's OAuth credentials are independently optional env
            // vars; BetterAuth accepts the `undefined` they read as `string |
            // undefined` and simply leaves the provider unconfigured. The
            // provider config type narrows to `string`, so cast to preserve the
            // runtime value (which may be `undefined`) without widening it.
            socialProviders: {
                discord: {
                    clientId: /** @type {string} */ (process.env.AUTH_DISCORD_ID),
                    clientSecret: /** @type {string} */ (process.env.AUTH_DISCORD_SECRET),
                },
                github: {
                    clientId: /** @type {string} */ (process.env.AUTH_GITHUB_ID),
                    clientSecret: /** @type {string} */ (process.env.AUTH_GITHUB_SECRET),
                },
                google: {
                    clientId: /** @type {string} */ (process.env.AUTH_GOOGLE_ID),
                    clientSecret: /** @type {string} */ (process.env.AUTH_GOOGLE_SECRET),
                },
            },
            user: {
                validateUserInfo: storeProviderPicture,
                additionalFields: {
                    role: {
                        type: 'string',
                        defaultValue: ROLE.USER,
                        input: false,
                    },
                    // better-auth drops a column that is not declared here, so without this
                    // the guards never see a ban.
                    banned: {
                        type: 'boolean',
                        defaultValue: false,
                        input: false,
                    },
                    // Consent to fetch the user's Gravatar (#706). Off by default;
                    // the profile page switch sets it through updateUser.
                    gravatarOptIn: {
                        type: 'boolean',
                        defaultValue: false,
                        input: true,
                    },
                },
            },
        })
    :   null;
