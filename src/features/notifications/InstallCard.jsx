'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Button from '@/shared/components/Button/Button';
import { isReturnVisit } from '@/shared/hooks/useLiveData.mjs';
import { useTrack } from '@/shared/hooks/useTrack.mjs';
import { tryCatch } from '@/shared/utils/tryCatch.mjs';
import {
    STORAGE_KEY,
    isIosTab,
    isSnoozed,
    snooze,
} from '@/features/notifications/installPrompt.mjs';

const STEP = 'flex items-center gap-3 border-t border-ghost py-2';
const STEP_NUMBER = 'font-mono font-bold text-primary';
const ICON =
    'inline-block size-5 shrink-0 fill-none stroke-current stroke-[1.6] align-middle';

/** The page menu of Safari on an iPhone, left of the address: a puzzle piece above two lines. */
function PageMenuIcon() {
    return (
        <svg viewBox="0 0 20 20" role="img" aria-label="the page menu" className={ICON}>
            <path d="M3.5 2h6v2.2a1.4 1.4 0 1 1 0 2.6V9h-6z" className="fill-current" />
            <path d="M3 13h14M3 17h9.5" />
        </svg>
    );
}

/** The Share symbol of Apple: an arrow out of a box. */
function ShareIcon() {
    return (
        <svg
            viewBox="0 0 20 20"
            role="img"
            aria-label="the Share symbol"
            className={ICON}
        >
            <path d="M10 13V2M6.5 5.5 10 2l3.5 3.5M6 8H4v10h12V8h-2" />
        </svg>
    );
}

/**
 * The offer to install the site as an app. It comes by itself from the second visit on, where
 * the browser can install: a button in Chrome and Edge, the steps on an iPhone or iPad.
 *
 * @param {object} props - Component props.
 * @param {boolean} props.isRequested - The visitor pressed "Get notifications".
 * @param {() => void} props.onClose - The visitor closed the requested card.
 */
export default function InstallCard({ isRequested, onClose }) {
    const [prompt, setPrompt] = useState(
        /** @type {BeforeInstallPromptEvent | null} */ (null),
    );
    const [isIos, setIsIos] = useState(false);
    const [isOffered, setIsOffered] = useState(false);
    const titleRef = useRef(/** @type {HTMLHeadingElement | null} */ (null));
    const track = useTrack();

    const platform =
        isIos ? 'ios'
        : prompt ? 'chromium'
        : null;
    const isOpen = platform !== null && (isOffered || isRequested);
    const source = isRequested ? 'button' : 'auto';

    useEffect(() => {
        const onPrompt = (event) => setPrompt(event);
        const onInstalled = () => setPrompt(null);
        // An answer in another tab counts here too.
        const onStorage = ({ key }) => key === STORAGE_KEY && setIsOffered(false);
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        window.addEventListener('storage', onStorage);
        setPrompt(window.installPrompt ?? null);
        setIsIos(isIosTab());
        setIsOffered(isReturnVisit && !isSnoozed());
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        // The card can open before the tracker is there, and `track` drops such an event.
        const send = () => {
            if (!window.umami) return;
            clearInterval(timer);
            track('install-show', { platform, source });
        };
        const timer = setInterval(send, 500);
        send();
        return () => clearInterval(timer);
    }, [isOpen, platform, source, track]);

    // Only a card that the visitor asked for takes the focus, and gives it back.
    useEffect(() => {
        if (!isRequested) return;
        const opener = /** @type {HTMLElement | null} */ (document.activeElement);
        titleRef.current?.focus();
        return () => opener?.focus();
    }, [isRequested]);

    if (!isOpen) return null;

    /** @param {'later' | 'never'} choice - Button that the visitor pressed. */
    function dismiss(choice) {
        track(`install-${choice}`, { platform });
        snooze(choice);
        setIsOffered(false);
    }

    function close() {
        track('install-close', { platform });
        // The visitor asked for the steps while the offer was open.
        if (isOffered) snooze('later');
        setIsOffered(false);
        onClose();
    }

    async function install() {
        if (!prompt) return;
        track('install-start', { platform });
        // The browser accepts one `prompt()` for each event, so the card closes at once.
        window.installPrompt = null;
        setPrompt(null);
        const { data: choice } = await tryCatch(
            prompt.prompt().then(() => prompt.userChoice),
        );
        if (choice?.outcome === 'accepted') track('install-accept', { platform });
        else {
            track('install-decline', { platform });
            snooze('later');
            setIsOffered(false);
        }
    }

    return (
        <section
            aria-labelledby="install-title"
            onKeyDown={(event) => {
                if (event.key !== 'Escape') return;
                if (isRequested) close();
                else dismiss('later');
            }}
            className="fixed inset-x-2 bottom-14 z-50 max-h-[calc(100dvh-8rem)] overflow-y-auto border border-l-[6px] border-ghost border-l-primary bg-surface-1 p-4 md:right-auto md:bottom-4 md:left-4 md:w-96"
        >
            <div className="flex items-start gap-3">
                <Image
                    src="/favicons/web-app-manifest-192x192.png"
                    alt=""
                    width={44}
                    height={44}
                />
                <div>
                    <h2
                        id="install-title"
                        ref={titleRef}
                        tabIndex={-1}
                        className="text-body! outline-none"
                    >
                        {isIos ?
                            'Get war alerts on this device'
                        :   'Install Helldivers Bot'}
                    </h2>
                    <p className="mb-0! text-small">
                        {isIos ?
                            'Add Helldivers Bot to your Home Screen. Notifications only work from there.'
                        :   'Open the live war map like an app, and get notifications when a battle starts or ends, or a war is won.'
                        }
                    </p>
                </div>
            </div>
            {isIos ?
                <>
                    <ol className="mt-3 mb-0 list-none p-0 text-small">
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>1</span>
                            <span>
                                Tap <PageMenuIcon /> left of the address, then{' '}
                                <b>Share</b> <ShareIcon />
                            </span>
                        </li>
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>2</span>
                            <span>
                                Tap <b>Add to Home Screen</b>{' '}
                                <svg
                                    viewBox="0 0 20 20"
                                    aria-hidden="true"
                                    className={ICON}
                                >
                                    <path d="M10 6.5v7M6.5 10h7" />
                                    <rect x="3" y="3" width="14" height="14" rx="3" />
                                </svg>
                                . Not in the list? Tap <b>View More</b> first
                            </span>
                        </li>
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>3</span>
                            <span>
                                Open the app, then tap <b>Enable notifications</b>
                            </span>
                        </li>
                    </ol>
                    <p className="mb-0! text-small text-text/75">
                        Is <ShareIcon /> already on the screen? Tap it directly. On iOS 26
                        it can be under <b>•••</b>. No such option? Open helldivers.bot in
                        Safari.
                    </p>
                </>
            :   <p className="mt-3 mb-0! text-small text-text/75">
                    Notifications still off? Press <b>Enable notifications</b> in the app.
                </p>
            }
            <div className="mt-3 flex flex-wrap gap-2">
                {prompt && (
                    <Button
                        variant="solid"
                        size="touch"
                        onClick={install}
                        className="w-full"
                    >
                        Install
                    </Button>
                )}
                {isRequested ?
                    <Button
                        variant="outline"
                        size="touch"
                        onClick={close}
                        className="grow"
                    >
                        Close
                    </Button>
                :   <>
                        <Button
                            variant="outline"
                            size="touch"
                            onClick={() => dismiss('later')}
                            className="grow"
                        >
                            Remind me later
                        </Button>
                        <Button
                            variant="quiet"
                            size="touch"
                            onClick={() => dismiss('never')}
                            className="grow"
                        >
                            Don&apos;t remind me again
                        </Button>
                    </>
                }
            </div>
        </section>
    );
}
