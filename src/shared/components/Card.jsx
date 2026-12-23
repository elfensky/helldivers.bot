/**
 * A panel with a title row. `!` on the title: the heading rules in `layout.css` are
 * unlayered, so they win over Tailwind classes.
 *
 * @param {object} props - Component props.
 * @param {string} props.title - Title of the panel.
 * @param {import('react').ReactNode} [props.aside] - Short text or a control beside the title.
 * @param {string} [props.className] - Extra classes.
 * @param {import('react').ReactNode} props.children - Rows, or a `<CardBody>`.
 */
export default function Card({ title, aside, className = '', children }) {
    return (
        <section className={`border border-ghost bg-surface-1 ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-ghost px-4 py-3">
                <h2 className="text-h2! sm:text-h3!">{title}</h2>
                {aside && <span className="text-small text-text/75">{aside}</span>}
            </div>
            <div className="divide-y divide-ghost">{children}</div>
        </section>
    );
}

/** @param {{ children: import('react').ReactNode }} props - Free content of a card. */
export function CardBody({ children }) {
    return <div className="flex flex-col items-start gap-3 p-4">{children}</div>;
}

/**
 * One line of a card: text on the left, a control on the right.
 *
 * @param {object} props - Component props.
 * @param {import('react').ReactNode} props.label - What the row is.
 * @param {import('react').ReactNode} [props.hint] - Help text below it.
 * @param {import('react').ReactNode} [props.children] - The control.
 */
export function CardRow({ label, hint, children }) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
            <div>
                <span className="break-words">{label}</span>
                {hint && <span className="block text-small text-text/75">{hint}</span>}
            </div>
            {children}
        </div>
    );
}
