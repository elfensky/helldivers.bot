let initialized = false;

export async function ensureMermaidInit() {
    if (initialized) return;
    const mermaid = (await import('mermaid')).default;
    mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
            darkMode: true,
            background: '#131313',
            primaryColor: '#1c1b1b',
            primaryBorderColor: '#2a2a2a',
            primaryTextColor: 'hsl(0, 0%, 80%)',
            lineColor: '#6b7280',
            // Without these two, mermaid calculates the colour with CSS that older browsers lack.
            nodeTextColor: 'hsl(0, 0%, 80%)',
            flowchartEdgeLabelColor: 'hsl(0, 0%, 80%)',
            fontFamily: 'Inter, Arial, sans-serif',
            fontSize: '13px',
        },
        flowchart: {
            useMaxWidth: true,
            curve: 'basis',
            wrappingWidth: 220,
        },
    });
    initialized = true;
}
