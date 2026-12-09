-- Gravatar opt-in (#706): off by default; the profile page switch sets it.
ALTER TABLE "User" ADD COLUMN "gravatarOptIn" BOOLEAN NOT NULL DEFAULT false;
