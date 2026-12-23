import { factionCards, mapLinks } from '@/features/dashboard/factionCards.mjs';
import { computeLiveMapState } from '@/shared/utils/game/computeMapState.mjs';
import { pulseDelay, SUPER_EARTH_SLOT } from '@/shared/utils/game/pulseDelays.mjs';

const NOW = 1_700_000_000;
const VIEWS = ['sector', 'campaign'];

const event = (o) => ({
    start_time: NOW - 3600,
    end_time: NOW + 3600,
    points: 60,
    points_max: 100,
    status: 'active',
    ...o,
});
const liveData = (events, bugs = {}) => ({
    status: [0, 1, 2].map((enemy) => ({
        enemy,
        points: 5,
        points_max: 100,
        points_taken: 0,
        status: 'active',
        ...(enemy === 0 && { points: 55, ...bugs }),
    })),
    events,
});
const cards = (view, events, bugs) => {
    const data = liveData(events, bugs);
    return factionCards(data, computeLiveMapState(data), view, NOW);
};

// No mocks: the rules, the map state and the forecasts run as on the page.
describe('factionCards', () => {
    test('a quiet front shows the sector, or the campaign in faction view', () => {
        const [sector] = cards('sector', []);
        expect(sector).toMatchObject({ key: 'frontier-0', faction: 0, sector: 6 });
        expect(sector.card).toMatchObject({
            action: 'capturing',
            barLabel: 'SECTOR_PROGRESS',
            points: 5,
            pointsMax: 10,
        });
        expect(sector.card.percent).toBeCloseTo(50);

        const [faction] = cards('campaign', []);
        expect(faction.card).toMatchObject({
            barLabel: 'FACTION_PROGRESS',
            points: 55,
            pointsMax: 100,
            alert: false,
        });
        expect(faction.card.pulseDelay).toBeUndefined();
    });

    test('a front defense takes the sector card over and only marks the faction card', () => {
        const defend = event({ type: 'defend', enemy: 0, region: 6 });
        expect(cards('sector', [defend])[0].card).toMatchObject({
            action: 'defending',
            barLabel: 'CAPITAL_DEFENSE',
            percent: 60,
            points: 60,
            endTime: NOW + 3600,
            pace: { status: 'ahead' },
            eventEta: { mode: 'verdict' },
            pulseDelay: pulseDelay(0),
        });

        const faction = cards('campaign', [defend])[0].card;
        expect(faction).toMatchObject({
            barLabel: 'FACTION_PROGRESS',
            points: 55,
            alert: true,
            pulseDelay: pulseDelay(0),
        });
        expect(faction.endTime).toBeUndefined();
        expect(faction.pace).toBeUndefined();
        expect(faction.eventEta).toBeUndefined();
    });

    test.each(VIEWS)(
        '%s view: the Super Earth defense replaces the front card',
        (view) => {
            const all = cards(view, [event({ type: 'defend', enemy: 1, region: 0 })]);
            expect(all.map((c) => c.key)).toEqual([
                'frontier-0',
                'frontier-1',
                'frontier-2',
            ]);
            expect(all[1]).toMatchObject({ faction: 3, sector: 0, attacker: 1 });
            expect(all[1].card).toMatchObject({
                factionIndex: 1,
                barLabel: 'SUPER_EARTH_DEFENSE',
                percent: 60,
                pulseDelay: pulseDelay(SUPER_EARTH_SLOT),
            });
            expect(all[1].card.view).toBeUndefined();
        },
    );

    test.each(VIEWS)('%s view: the homeworld assault replaces the front card', (view) => {
        const all = cards(view, [event({ type: 'attack', enemy: 0, region: 11 })], {
            points: 100,
        });
        expect(all.map((c) => c.key)).toEqual(['frontier-1', 'frontier-2', 'attack-0']);
        expect(all[2]).toMatchObject({ faction: 0, sector: 11 });
        expect(all[2].card).toMatchObject({
            barLabel: 'HOMEWORLD_ASSAULT',
            view: 'sector',
            percent: 60,
            endTime: NOW + 3600,
        });
    });

    test('an assault that only the map knows shows the values of the map', () => {
        const data = liveData([event({ type: 'attack', enemy: 0, region: 11 })], {
            points: 100,
        });
        const map = computeLiveMapState(data);
        const card = factionCards({ ...data, events: [] }, map, 'campaign', NOW).at(
            -1,
        ).card;
        expect(card).toMatchObject({
            barLabel: 'HOMEWORLD_ASSAULT',
            view: 'campaign',
            points: 60,
            factionMap: map[0],
        });
        expect(card.endTime).toBeUndefined();
    });

    test('a defeated faction shows its first event and its conquest', () => {
        const bugs = { status: 'defeated' };
        const past = [
            event({ type: 'attack', enemy: 0, status: 'success', end_time: NOW - 60 }),
            event({ type: 'defend', enemy: 0, status: 'fail', start_time: NOW - 9000 }),
        ];
        expect(cards('sector', past, bugs)[0]).toMatchObject({
            isDefeated: true,
            sector: null,
            card: { startTime: NOW - 9000, endTime: NOW - 60, view: 'sector' },
        });
        expect(cards('sector', [], bugs)[0].card).toMatchObject({
            startTime: null,
            endTime: null,
        });
    });
});

describe('mapLinks', () => {
    const links = (events, bugs) => {
        const data = liveData(events, bugs);
        return mapLinks(data, computeLiveMapState(data), NOW);
    };
    const superEarthDefense = event({ type: 'defend', enemy: 0, region: 0 });
    const assault = event({ type: 'attack', enemy: 0, region: 11 });

    test('one link per enemy, and none for a safe Super Earth', () => {
        const result = links([]);
        expect(result.map((l) => l?.cardId)).toEqual([
            'frontier-0',
            'frontier-1',
            'frontier-2',
            undefined,
        ]);
        expect(result[0].label).toMatch(/^Bugs: 5 of 10 sectors captured, fighting for /);
    });

    test('an attacked Super Earth and its attacker both link to the defense card', () => {
        const [bugs, , , superEarth] = links([superEarthDefense]);
        expect(bugs).toEqual({
            cardId: 'frontier-0',
            label: 'Bugs: attacking Super Earth',
        });
        expect(superEarth).toEqual({
            cardId: 'frontier-0',
            label: 'Super Earth: under attack',
        });
    });

    test('during an assault the link goes to the assault card', () => {
        const [bugs] = links([assault], { points: 100 });
        expect(bugs.cardId).toBe('attack-0');
        expect(bugs.label).toMatch(/^Bugs: 10 of 10 sectors captured, assault on /);
    });

    test('a defeated enemy links to its defeated card', () => {
        const [bugs] = links([], { points: 100, status: 'defeated' });
        expect(bugs).toEqual({ cardId: 'frontier-0', label: 'Bugs: defeated' });
    });

    test.each([
        ['that has not joined', { points: 0, status: 'hidden' }],
        ['between the last sector and the assault', { points: 100 }],
    ])('an enemy %s has no card, so no link', (_name, bugs) => {
        expect(links([], bugs)[0]).toBeNull();
    });

    test.each(VIEWS)('each link has its card in the %s view', (view) => {
        for (const [events, bugs] of [
            [[], {}],
            [[superEarthDefense], {}],
            [[assault], { points: 100 }],
            [[assault], {}], // the map is older than the events
        ]) {
            const keys = cards(view, events, bugs).map((c) => c.key);
            for (const link of links(events, bugs).filter(Boolean))
                expect(keys).toContain(link.cardId);
        }
    });
});
