-- The app does not use the provider tokens of earlier sign-ins, and it cannot read them now:
-- tokens are stored encrypted from this version on (account.encryptOAuthTokens in src/auth.js).
UPDATE "Account" SET "accessToken" = NULL, "refreshToken" = NULL, "idToken" = NULL;
