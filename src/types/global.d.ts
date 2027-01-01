declare global {
    /** Chrome and Edge only, so the DOM types do not have it. */
    interface BeforeInstallPromptEvent extends Event {
        prompt: () => Promise<unknown>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    }
    interface Window {
        installPrompt?: BeforeInstallPromptEvent | null;
        umami?: {
            track: (
                event: string | ((props: Record<string, unknown>) => Record<string, unknown>),
                data?: Record<string, unknown>,
            ) => void;
            identify: (
                id: string | Record<string, unknown>,
                data?: Record<string, unknown>,
            ) => void;
        };
    }
}

export {};
