export function createFlowConfig({
    views,
    flows = {},
    legend,
    title,
    description,
    details,
}) {
    return { views, flows, legend, title, description, details };
}
