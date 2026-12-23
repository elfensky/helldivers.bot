'use client';
import { useState, useCallback, useRef } from 'react';
import * as Sentry from '@sentry/nextjs';
import { toast } from 'sonner';
import { sendTestNotification } from '@/features/admin/actions.mjs';
import { showEventToast } from '@/features/notifications/EventToast';
import { addDismissedEvent } from '@/features/notifications/dismissedEvents.mjs';
import Button from '@/shared/components/Button/Button';
import Card, { CardBody } from '@/shared/components/Card';

/** @type {import('@/shared/enums/events.mjs').EventChangeKind[]} */
const PUSH_KINDS = ['event_started', 'event_won', 'event_lost'];
/** @type {import('@/shared/enums/events.mjs').EventChangeKind[]} */
const TOAST_KINDS = ['event_started', 'event_won', 'event_lost', 'catch_up'];
const KIND_LABELS = {
    event_started: 'Started',
    event_won: 'Won',
    event_lost: 'Lost',
    catch_up: 'Active',
};

/**
 * Pick a random event type, biased by kind.
 * @param {string} kind - The Sonner toast kind being simulated.
 * @returns {import('@/shared/enums/events.mjs').EventType}
 */
function randomType(kind) {
    if (kind === 'event_started' || kind === 'catch_up') return 'defend';
    return Math.random() > 0.5 ? 'defend' : 'attack';
}

/**
 * Derive event.status from the Sonner toast kind.
 * @param {string} kind - The Sonner toast kind being simulated.
 * @returns {import('@/shared/enums/events.mjs').EventStatus}
 */
function statusForKind(kind) {
    if (kind === 'event_won') return 'success';
    if (kind === 'event_lost') return 'fail';
    return 'active';
}

/** @typedef {import('@/shared/enums/events.mjs').Event} TestEvent */

/**
 * Build a fresh fake event with random faction, region, and high-range
 * event_id (900M+ range to avoid collision with real HD1 ids 1-100k).
 * @param {string} kind - The Sonner toast kind being simulated.
 * @returns {TestEvent}
 */
function freshTestEvent(kind) {
    const type = randomType(kind);
    const enemy = Math.floor(Math.random() * 3);
    const region = type === 'attack' ? 11 : Math.floor(Math.random() * 10) + 1;
    const event_id = 900_000_000 + Math.floor(Math.random() * 100_000_000);
    return { event_id, enemy, region, type, status: statusForKind(kind) };
}

const LABEL = 'font-mono text-small text-text/75 uppercase';

export default function DebugTools() {
    /** @type {[Record<string, string>, import('react').Dispatch<import('react').SetStateAction<Record<string, string>>>]} */
    const [pushStatus, setPushStatus] = useState(
        /** @type {Record<string, string>} */ ({}),
    );
    const [pushMessage, setPushMessage] = useState(
        /** @type {{ text: string, isError: boolean } | null} */ (null),
    );

    // Currently-simulated test toast event. `Started` creates a fresh one;
    // `Won`/`Lost`/`Active` update its status in place (same event_id)
    // so the tester can exercise the dismissal/status-change flow.
    const testEventRef = useRef(/** @type {TestEvent | null} */ (null));

    // Parallel ref for the push notification tester. Kept separate from
    // testEventRef so toast and push tests don't cross-contaminate.
    // `Started` creates a fresh event; `Won`/`Lost` re-use the same id
    // so the browser replaces the existing notification via tag dedupe.
    const testPushEventRef = useRef(/** @type {TestEvent | null} */ (null));

    const buildOrUpdateTestEvent = useCallback(
        /**
         * @param {string} kind - The Sonner toast kind being simulated.
         * @returns {TestEvent}
         */
        (kind) => {
            const status = statusForKind(kind);
            if (kind === 'event_started' || !testEventRef.current) {
                testEventRef.current = freshTestEvent(kind);
            } else {
                testEventRef.current = { ...testEventRef.current, status };
            }
            return testEventRef.current;
        },
        [],
    );

    const buildOrUpdatePushEvent = useCallback(
        /**
         * @param {string} kind - The Sonner toast kind being simulated.
         * @returns {TestEvent}
         */
        (kind) => {
            if (kind === 'event_started' || !testPushEventRef.current) {
                testPushEventRef.current = freshTestEvent(kind);
            }
            return testPushEventRef.current;
        },
        [],
    );

    const handleTestPush = useCallback(
        async (kind) => {
            setPushStatus((prev) => ({ ...prev, [kind]: 'sending' }));
            setPushMessage(null);

            const event = buildOrUpdatePushEvent(kind);
            const result = await sendTestNotification({
                enemy: event.enemy,
                region: event.region,
                type: event.type,
                kind,
                event_id: event.event_id,
            });

            if (result.errors) {
                const msg = Object.values(result.errors).join('; ');
                setPushMessage({ text: msg, isError: true });
                setPushStatus((prev) => ({ ...prev, [kind]: 'idle' }));
            } else {
                const parts = [`Sent to ${result.data.sent}`];
                if (result.data.stale > 0) parts.push(`${result.data.stale} stale`);
                setPushMessage({ text: parts.join(', '), isError: false });
                setPushStatus((prev) => ({ ...prev, [kind]: 'cooldown' }));
                setTimeout(
                    () => setPushStatus((prev) => ({ ...prev, [kind]: 'idle' })),
                    5_000,
                );
            }
        },
        [buildOrUpdatePushEvent],
    );

    return (
        <Card title="Debug tools">
            <CardBody>
                <div className="flex flex-wrap items-center gap-2">
                    <span className={LABEL}>Toasts</span>
                    {TOAST_KINDS.map((kind) => (
                        <Button
                            key={kind}
                            variant="outline"
                            size="touch"
                            data-umami-event={`debug-toast-${kind}`}
                            onClick={() => {
                                const event = buildOrUpdateTestEvent(kind);
                                const alertColor =
                                    kind === 'event_won' ? 'var(--color-success)' : (
                                        'var(--color-danger)'
                                    );
                                showEventToast(event, kind, {
                                    duration: 8000,
                                    alertColor,
                                    onDismiss: () =>
                                        addDismissedEvent(event.event_id, event.status),
                                });
                            }}
                        >
                            {KIND_LABELS[kind]}
                        </Button>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className={LABEL}>Push</span>
                    {PUSH_KINDS.map((kind) => {
                        const s = pushStatus[kind] || 'idle';
                        return (
                            <Button
                                key={kind}
                                variant="outline"
                                size="touch"
                                data-umami-event={`debug-push-${kind}`}
                                onClick={() => handleTestPush(kind)}
                                disabled={s !== 'idle'}
                            >
                                {s === 'sending' ?
                                    '...'
                                : s === 'cooldown' ?
                                    'Sent'
                                :   KIND_LABELS[kind]}
                            </Button>
                        );
                    })}
                    {pushMessage && (
                        <span
                            className={`text-small ${pushMessage.isError ? 'text-danger' : 'text-text/75'}`}
                        >
                            {pushMessage.text}
                        </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className={LABEL}>Error</span>
                    <Button
                        variant="outline"
                        size="touch"
                        onClick={() => {
                            const err = new Error(
                                'Admin test error — verifying GlitchTip integration',
                            );
                            Sentry.captureException(err);
                            toast.success('Error sent to GlitchTip');
                        }}
                        data-umami-event="debug-trigger-error"
                    >
                        Trigger
                    </Button>
                </div>
            </CardBody>
        </Card>
    );
}
