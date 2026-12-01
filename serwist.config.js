import { serwist } from '@serwist/next/config';

// No precache entry for `/`: the precache serves its entries cache-first, and
// `/` renders the session (header, admin widget). Pages go to the runtime
// NetworkFirst cache instead, so offline they show the last copy seen online.
// `precachePrerendered: false` keeps it so: a route that becomes static later
// is not served cache-first from the precache either.
export default serwist({
    swSrc: 'src/sw.js',
    swDest: 'public/sw.js',
    precachePrerendered: false,
});
