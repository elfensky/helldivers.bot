import DocsSidebar from './components/DocsSidebar';
import { SITE_URL } from '@/config/site.mjs';
import JsonLd from '@/shared/components/JsonLd';

const structuredData = [
    {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        inLanguage: 'en',
        author: {
            '@type': 'Person',
            name: 'Andrei Lavrenov',
            url: 'https://lav.ren',
        },
        isPartOf: {
            '@type': 'WebSite',
            url: SITE_URL,
        },
    },
    {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: SITE_URL,
            },
            {
                '@type': 'ListItem',
                position: 2,
                name: 'Docs',
                item: `${SITE_URL}/docs`,
            },
        ],
    },
];

export default function DocsLayout({ children }) {
    return (
        <div className="min-h-[calc(100dvh-80px)] w-full lg:grid lg:gutters lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-x-8">
            <JsonLd data={structuredData} />
            <DocsSidebar />
            <div className="gutters py-8 lg:px-0">{children}</div>
        </div>
    );
}
