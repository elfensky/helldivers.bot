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

// A row of the iOS share sheet. The corners are round because it is a picture of iOS, not our own UI.
const IOS_ROW =
    'inline-flex items-center gap-2 rounded-[10px] bg-[#48484a] px-3 py-1.5 text-white';

/** The page menu of Safari: a puzzle piece above two lines. Drawn on a 20 by 20 grid. */
function PageMenuShape() {
    return (
        <>
            <path
                d="M4 1.5h5.3a1 1 0 0 1 1 1v2.1a1.3 1.3 0 1 1 0 1.8v1.8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6.1h.7a1.2 1.2 0 1 0 0-1.2H3V2.5a1 1 0 0 1 1-1z"
                fill="#9d9d9f"
                stroke="none"
            />
            <path d="M3.8 12.8h12.4M3.8 17.1h8" strokeWidth="1.7" />
        </>
    );
}

/** The address bar of Safari on iOS 27, with a ring around the page menu. */
function AddressBar() {
    return (
        <svg
            viewBox="0 0 265 37"
            aria-hidden="true"
            className="mt-2 w-full fill-none stroke-white stroke-[1.5]"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <g fill="#3a3839" stroke="none">
                <circle cx="18.5" cy="18.5" r="18" />
                <rect x="42.5" y=".5" width="180" height="36" rx="18" />
                <circle cx="246.5" cy="18.5" r="18" />
            </g>
            <path d="M21 11.8l-7.2 6.7 7.2 6.7" />
            <g transform="translate(52.4 9.2) scale(.87)">
                <PageMenuShape />
            </g>
            <circle cx="61" cy="17.6" r="13.5" className="stroke-primary stroke-2" />
            <text
                x="134"
                y="22.8"
                textAnchor="middle"
                fontSize="12"
                fontFamily="system-ui, sans-serif"
                fill="#fff"
                stroke="none"
            >
                helldivers.bot
            </text>
            <path d="M206 14.3a5.2 5.2 0 1 0 5.2 5.2M204.6 11.6l2.8 2.7-2.8 2.7" />
            <path d="M242.2 23h-1.4a2.6 2.6 0 0 1-2.6-2.6v-7.3a2.6 2.6 0 0 1 2.6-2.6h7.3a2.6 2.6 0 0 1 2.6 2.6v1.1" />
            <rect x="242.2" y="14.2" width="12.3" height="12.3" rx="2.6" />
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
            <path d="M10 12.5V2M6.8 5.2 10 2l3.2 3.2M7.2 7.5H5.5A1.5 1.5 0 0 0 4 9v7.5A1.5 1.5 0 0 0 5.5 18h9a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5h-1.7" />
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
                        {isIos ? 'Get war alerts on this device' : 'Install Hellbot'}
                    </h2>
                    <p className="mb-0! text-small">
                        {isIos ?
                            'Add Hellbot to your Home Screen. Notifications only work from there.'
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
                            <span className="grow">
                                Tap the menu left of the address
                                <AddressBar />
                            </span>
                        </li>
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>2</span>
                            <span>Tap</span>
                            <b className={IOS_ROW}>
                                <span aria-hidden="true">
                                    <ShareIcon />
                                </span>
                                Share
                            </b>
                        </li>
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>3</span>
                            <span>Tap</span>
                            <span>
                                <b className={IOS_ROW}>
                                    <svg
                                        viewBox="0 0 20 20"
                                        aria-hidden="true"
                                        className={ICON}
                                    >
                                        <path d="M10 6.4v7.2M6.4 10h7.2" />
                                        <rect
                                            x="3"
                                            y="3"
                                            width="14"
                                            height="14"
                                            rx="3.7"
                                        />
                                    </svg>
                                    Add to Home Screen
                                </b>
                                <span className="mt-1.5 flex items-center gap-1.5">
                                    Not there? First tap
                                    <svg
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                        className="size-6 shrink-0 fill-none stroke-white stroke-[1.6]"
                                    >
                                        <circle
                                            cx="12"
                                            cy="12"
                                            r="12"
                                            fill="#48484a"
                                            stroke="none"
                                        />
                                        <path d="M7.5 10.2 12 14.4l4.5-4.2" />
                                    </svg>
                                    <b>View More</b>
                                </span>
                            </span>
                        </li>
                        <li className={STEP}>
                            <span className={STEP_NUMBER}>4</span>
                            <span>
                                Open Hellbot, then tap <b>Enable notifications</b>
                            </span>
                        </li>
                    </ol>
                    <p className="mb-0! text-small text-text/75">
                        Is <ShareIcon /> already on the screen? Start there. On iOS 26,
                        tap <b>•••</b> first. No such option? Open helldivers.bot in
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
