import { after } from 'next/server';
import { methodNotAllowed } from '@/shared/utils/api/methodNotAllowed.mjs';
import { generateOpenApiSpec } from '@/shared/utils/api/openapiRegistry.mjs';
import { umamiTrackEvent } from '@/shared/utils/umami.mjs';

const spec = generateOpenApiSpec();

/** GET /api/openapi.json: the OpenAPI description of the public API. It needs no key. */
export function GET() {
    after(() => umamiTrackEvent('API | openapi', '/api/openapi.json', 'api-openapi'));
    // No response envelope: tools such as Swagger and Postman read the file as it is, also
    // from a page on another site.
    return Response.json(spec, {
        headers: {
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*',
        },
    });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
