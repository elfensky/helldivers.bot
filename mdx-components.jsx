import MermaidDiagram from '@/shared/components/MermaidDiagram/MermaidDiagram';

/**
 * The id of a heading, so that a link such as `/docs/data-flow#poller-lease` goes to it.
 * @param {import('react').ReactNode} node - The heading: text, or text with code in it.
 * @returns {string}
 */
export function headingId(node) {
    /** @param {any} part @returns {string} */
    const text = (part) =>
        Array.isArray(part) ? part.map(text).join('')
        : part?.props ? text(part.props.children)
        : String(part ?? '');
    return text(node)
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s/g, '-');
}

/** @param {import('react').ComponentProps<'a'>} props */
function DocsLink(props) {
    return (
        <a
            {...props}
            className="text-primary underline decoration-primary/30 hover:decoration-primary"
        />
    );
}

/**
 * Draws a ```mermaid block. Its `accTitle` line is the name for a screen reader.
 * @param {{ definition: string }} props
 */
function MermaidFence({ definition }) {
    const title = definition.match(/accTitle: *(.+)/)?.[1] ?? 'Diagram';
    return (
        <MermaidDiagram
            id={headingId(title)}
            definition={definition}
            config={{ description: title, views: [], flows: {}, details: {}, legend: [] }}
            className="mb-4"
        />
    );
}

export function useMDXComponents(components) {
    return {
        h1: ({ children }) => (
            <h1 className="font-display text-3xl text-primary">{children}</h1>
        ),
        h2: ({ children }) => (
            <h2
                id={headingId(children)}
                className="mt-8 mb-4 scroll-mt-24 font-display text-xl text-text"
            >
                {children}
            </h2>
        ),
        h3: ({ children }) => (
            <h3
                id={headingId(children)}
                className="mt-6 mb-2 scroll-mt-24 font-display text-lg text-text"
            >
                {children}
            </h3>
        ),
        p: ({ children }) => <p className="mb-4 leading-[1.7] text-text">{children}</p>,
        a: DocsLink,
        // For a link with attributes, such as `data-umami-event`: MDX gives no style to a plain `<a>`.
        DocsLink,
        code: ({ children }) => (
            <code className="bg-surface-2 px-1.5 py-0.5 font-mono text-sm wrap-break-word text-text">
                {children}
            </code>
        ),
        pre: ({ children }) =>
            children?.props?.className === 'language-mermaid' ?
                <MermaidFence definition={children.props.children} />
            :   <pre className="mb-4 overflow-x-auto bg-surface-1 p-4 font-mono text-sm leading-relaxed text-text">
                    {children}
                </pre>,
        table: ({ children }) => (
            <div className="mb-4 overflow-x-auto">
                <table className="w-full border-collapse text-sm">{children}</table>
            </div>
        ),
        th: ({ children }) => (
            <th className="border border-ghost bg-surface-1 px-3 py-2 text-left font-semibold text-text">
                {children}
            </th>
        ),
        td: ({ children }) => (
            <td className="border border-ghost px-3 py-2 text-text">{children}</td>
        ),
        ul: ({ children }) => (
            <ul className="mb-4 list-disc pl-6 text-text">{children}</ul>
        ),
        ol: ({ children }) => (
            <ol className="mb-4 list-decimal pl-6 text-text">{children}</ol>
        ),
        li: ({ children }) => <li className="mb-1 leading-[1.7]">{children}</li>,
        blockquote: ({ children }) => (
            <blockquote className="mb-4 border-l-2 border-primary pl-4 text-text-muted italic">
                {children}
            </blockquote>
        ),
        hr: () => <hr className="my-8 border-ghost" />,
        ...components,
    };
}
