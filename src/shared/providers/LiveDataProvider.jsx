'use client';
import { LiveDataContext } from './LiveDataContext.mjs';
import { useLiveData } from '@/shared/hooks/useLiveData.mjs';
import { usePulseSync } from '@/shared/hooks/usePulseSync.mjs';
import LiveToasts from '@/features/notifications/LiveToasts';

/**
 * App-wide live data provider. Wraps children with SSE campaign data
 * via React Context so any page can access live state and receive
 * toast notifications.
 *
 * Must be rendered from a client component boundary (not a server
 * component) so that LiveToasts and the Sonner Toaster share the
 * same module singleton.
 *
 * @param {{initialData: object | null, initialMapState: object | null, initialNow: number, children: React.ReactNode}} props - Component props
 */
export default function LiveDataProvider({
    initialData,
    initialMapState,
    initialNow,
    children,
}) {
    const { data, mapState, status, prevData, isLeader, now } = useLiveData(
        initialData,
        initialMapState,
        initialNow,
    );
    usePulseSync();

    return (
        <LiveDataContext.Provider
            // `LiveDataContext` is explicitly typed `LiveStore | null`, so the
            // live value object below is assignable directly — no cast needed.
            value={{
                data,
                mapState,
                status,
                prevData,
                isLeader,
                now,
            }}
        >
            <LiveToasts prevData={prevData} data={data} isLeader={isLeader} />
            {children}
        </LiveDataContext.Provider>
    );
}
