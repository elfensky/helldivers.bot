import { z } from 'zod';

export const isValidNumber = z.preprocess(
    (val) => (typeof val === 'string' ? Number(val) : val),
    z.number().int().positive(),
);

// Bounds of the numbers that the HD1 API sends. A stored number sets list lengths and loop
// counts (the archive page, the war change detector), so no caller may store one outside them.
// MAX_SEASON is far above any real war number (162 at the end of 2026).
export const MAX_SEASON = 100_000;
export const seasonNumber = z.number().int().min(1).max(MAX_SEASON);
/** Faction id: 0 = Bugs, 1 = Cyborgs, 2 = Illuminate. */
export const enemyId = z.number().int().min(0).max(2);
/** Sector of an event: 0 to 10 for a defence, 11 for an attack on a homeworld. */
export const regionId = z.number().int().min(0).max(11);
