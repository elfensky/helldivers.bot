import { Fragment } from 'react';

/**
 * Server component that renders an OpenAPI schema as a property table.
 * Recursively handles nested objects and resolves $ref references.
 */

function resolveRef(schema, schemas) {
    if (schema?.$ref) {
        const name = schema.$ref.replace('#/components/schemas/', '');
        return { resolved: schemas?.[name] ?? schema, refName: name };
    }
    return { resolved: schema, refName: null };
}

function getTypeLabel(prop) {
    if (prop.enum) return prop.enum.map((v) => `"${v}"`).join(' | ');
    if (prop.type === 'object' && prop.properties) return 'object';
    if (prop.type === 'array') return 'array';
    return prop.type ?? 'any';
}

/** One row per property. The fields of a nested object follow their parent, with an indent. */
function SchemaRows({ schema, schemas, depth }) {
    const required = schema.required ?? [];

    return Object.entries(schema.properties).map(([name, prop]) => {
        const { resolved, refName } = resolveRef(prop, schemas);
        // The fields of a list are the fields of its items.
        const { resolved: nested } =
            resolved?.type === 'array' ?
                resolveRef(resolved.items, schemas)
            :   { resolved };
        const hasNested = nested?.type === 'object' && nested?.properties;

        return (
            <Fragment key={name}>
                <tr className="border-b border-ghost/50">
                    <td className="py-1.5 pr-3 align-top">
                        <code
                            className="font-mono text-small text-text"
                            style={{ paddingLeft: `${depth * 16}px` }}
                        >
                            {name}
                        </code>
                    </td>
                    <td className="py-1.5 pr-3 align-top font-mono text-small text-text">
                        {refName ?
                            <span title={`$ref: ${refName}`}>{refName}</span>
                        :   getTypeLabel(resolved)}
                    </td>
                    <td className="py-1.5 pr-3 align-top text-small">
                        {required.includes(name) ?
                            <span className="text-primary">yes</span>
                        :   <span className="text-text">no</span>}
                    </td>
                    <td className="py-1.5 align-top text-small text-text">
                        {resolved?.description ?? ''}
                    </td>
                </tr>
                {hasNested && (
                    <SchemaRows schema={nested} schemas={schemas} depth={depth + 1} />
                )}
            </Fragment>
        );
    });
}

export default function SchemaTable({ schema, schemas }) {
    if (!schema) return null;

    const { resolved } = resolveRef(schema, schemas);
    if (!resolved?.properties) {
        // Simple type (string, number, etc.) — show inline
        const label = getTypeLabel(resolved);
        if (label === 'any') return null;
        return <span className="font-mono text-small text-text">{label}</span>;
    }

    return (
        <div className="overflow-x-auto">
            <table className="mt-2 w-full text-body">
                <thead>
                    <tr className="border-b border-ghost text-left text-small tracking-wide text-text uppercase">
                        <th className="py-1.5 pr-3 font-semibold">Property</th>
                        <th className="py-1.5 pr-3 font-semibold">Type</th>
                        <th className="py-1.5 pr-3 font-semibold">Required</th>
                        <th className="py-1.5 font-semibold">Description</th>
                    </tr>
                </thead>
                <tbody>
                    <SchemaRows schema={resolved} schemas={schemas} depth={0} />
                </tbody>
            </table>
        </div>
    );
}
