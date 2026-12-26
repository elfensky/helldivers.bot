'use client';
import { useLiveDataContext } from '@/shared/providers/LiveDataContext.mjs';

/**
 * Small connection-status dot that reads poll status from LiveDataContext.
 * Used by HeaderNav and BottomNav to show real connection state.
 *
 * Three states: green (live — last poll succeeded), yellow (polling — request
 * in flight), red (offline — last poll failed or loaded from PWA cache).
 *
 * The dot is only for the eye. A screen reader hears one thing: the connection is lost.
 * Live and polling change every few seconds, so they say nothing.
 */
export default function StatusDot() {
    const { status } = useLiveDataContext();

    const color =
        {
            live: 'bg-success',
            polling: 'bg-warning',
            offline: 'bg-danger',
        }[status] ?? 'bg-warning';

    return (
        <>
            <span
                aria-hidden="true"
                className={`inline-block h-1.5 w-1.5 rounded-full ${color}`}
            />
            <span role="status" className="sr-only">
                {status === 'offline' && 'Connection lost'}
            </span>
        </>
    );
}
