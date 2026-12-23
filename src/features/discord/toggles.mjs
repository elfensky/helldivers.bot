/** The toggles of a channel, in the order of the form. `name` is the database column. */
export const TOGGLES = /** @type {const} */ ([
    { name: 'war_won', label: 'War won', hint: 'All three factions are defeated' },
    { name: 'war_lost', label: 'War lost', hint: 'Super Earth falls' },
    { name: 'war_started', label: 'War started', hint: 'A new war begins' },
    { name: 'factions', label: 'Factions', hint: 'A faction joins the war or falls' },
    { name: 'battles', label: 'Battles', hint: 'An attack or defence starts or ends' },
    { name: 'sectors', label: 'Sectors', hint: 'A sector is captured or lost' },
]);
