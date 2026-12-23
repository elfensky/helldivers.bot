/**
 * BetterAuth client-side utilities for React components.
 *
 * Exports signIn, signOut, and useSession for use in client components.
 * Sign-in uses OAuth social providers; sign-out redirects to '/'.
 *
 * @module auth-client
 */
import { createAuthClient } from 'better-auth/react';
import { purgeRuntimeCaches } from '@/shared/utils/purgePrivateCaches.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';

export const authClient = createAuthClient();

/**
 * Trigger OAuth sign-in flow for a social provider.
 * @param {string} provider - OAuth provider name ('discord', 'github', or 'google')
 * @param {{ callbackURL?: string }} [options] - Options. Defaults callbackURL to '/profile'.
 */
export const signIn = (provider, options = {}) =>
    authClient.signIn.social({
        provider,
        callbackURL: options.callbackURL || '/profile',
    });

/**
 * Sign out the current user, delete the service worker's runtime caches (they
 * hold pages rendered for this session), and redirect to '/'.
 */
export const signOut = () =>
    authClient.signOut({
        fetchOptions: {
            onSuccess: async () => {
                // No `caches` (insecure context, old browser): no worker, nothing cached.
                if (typeof caches !== 'undefined')
                    await tryCatch(purgeRuntimeCaches(caches));
                window.location.href = '/';
            },
        },
    });

/**
 * Initiate OAuth flow to link a new social provider to the current account.
 * @param {string} provider - OAuth provider name ('discord', 'github', or 'google')
 */
export const linkSocial = (provider) =>
    // An error adds `?error=<code>`. Without `errorCallbackURL`, it ends on a page of better-auth.
    authClient.linkSocial({
        provider,
        callbackURL: '/profile',
        errorCallbackURL: '/profile',
    });

/**
 * Unlink a social provider from the current account.
 * @param {string} accountId - The Better Auth account row ID (`account.id`, not the provider's ID)
 */
export const unlinkAccount = (accountId) => authClient.unlinkAccount({ accountId });

/**
 * Save the Gravatar choice on the current user (#706). better-auth refetches the
 * session after `/update-user`, so the header avatar follows at once.
 * @param {boolean} on - True to use the Gravatar picture, false to stop.
 */
export const setGravatarOptIn = (on) =>
    // `gravatarOptIn` is a server additionalField the client type does not infer.
    authClient.updateUser(/** @type {Record<string, boolean>} */ ({ gravatarOptIn: on }));

/** React hook for accessing the current session in client components. */
export const useSession = authClient.useSession;
