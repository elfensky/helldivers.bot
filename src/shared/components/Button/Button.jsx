const VARIANT = {
    // The one main action of a page.
    solid: 'border-primary bg-primary text-surface-0 hover:bg-transparent hover:text-primary',
    outline: 'border-text-muted text-text hover:border-primary hover:text-primary',
    quiet: 'border-transparent text-text underline hover:text-primary',
    primary: 'border-primary text-primary hover:bg-primary hover:text-surface-0',
    danger: 'border-danger text-danger hover:bg-danger hover:text-surface-0',
    success: 'border-success text-success hover:bg-success hover:text-surface-0',
    ghost: 'border-ghost text-text-muted hover:text-text',
    'faction-bugs':
        'border-faction-bugs text-faction-bugs hover:bg-faction-bugs hover:text-surface-0',
    'faction-cyborgs':
        'border-faction-cyborgs text-faction-cyborgs hover:bg-faction-cyborgs hover:text-surface-0',
    'faction-illuminate':
        'border-faction-illuminate text-faction-illuminate hover:bg-faction-illuminate hover:text-surface-0',
};

const SIZE = {
    icon: 'size-[40px] md:size-[30px] font-mono',
    sm: 'px-2 py-0.5 text-small font-semibold',
    md: 'px-3 py-1.5 text-small font-semibold',
    lg: 'px-4 py-2 text-body font-semibold',
    // At least 44 px high, for a finger.
    touch: 'min-h-11 min-w-11 px-4 py-2 text-body font-semibold',
};

/**
 * The look of a button, also for a link that must look like one.
 *
 * @param {string} variant - Key of `VARIANT`.
 * @param {string} size - Key of `SIZE`.
 * @returns {string} Class names.
 */
export const buttonClass = (variant, size) =>
    `inline-flex cursor-pointer items-center justify-center border transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${SIZE[size] ?? SIZE.sm} ${VARIANT[variant] ?? VARIANT.ghost}`;

/**
 * Native `<button>` props (so `...rest` passthrough like `title`, `aria-*`,
 * `data-umami-event` type-checks) plus our three custom props.
 *
 * @param {import('react').ComponentPropsWithoutRef<'button'> & {
 *   variant?: string,
 *   size?: string,
 *   active?: boolean,
 * }} props - Native button props plus `variant`, `size`, and `active`.
 */
export default function Button({
    variant = 'ghost',
    size = 'sm',
    active = true,
    onClick,
    disabled = false,
    type = 'button',
    className = '',
    children,
    ...rest
}) {
    const opacityClass = active ? '' : 'opacity-40';

    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={`${buttonClass(variant, size)} ${opacityClass} ${className}`}
            {...rest}
        >
            {children}
        </button>
    );
}
