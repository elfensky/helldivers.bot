import { useMemo } from 'react';
import GalaxyMap from '@/features/galaxy/Map';
import { computeMapStateAtEvent } from '@/shared/utils/game/computeMapStateAtEvent.mjs';

export default function ArchiveMap({ data, selectedEvent }) {
    const mapState = useMemo(
        () => computeMapStateAtEvent(selectedEvent, data),
        [selectedEvent, data],
    );

    return <GalaxyMap map={mapState} />;
}
