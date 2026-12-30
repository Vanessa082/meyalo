import type { ListingItem } from './event-listing.ts';

/**
 * Structured data for the website home page (schema.org JSON-LD), read by
 * search engines and assistants. Built only from published events of the last
 * build: nothing here may describe an event, rating or review that does not
 * exist. Pure, so the page stays thin.
 */

interface EventNode {
  '@type': 'Event';
  name: string;
  url: string;
  startDate: string;
  endDate?: string;
  eventAttendanceMode: string;
  eventStatus: string;
  location: {
    '@type': 'Place' | 'VirtualLocation';
    name?: string;
    url?: string;
    address?: {
      '@type': 'PostalAddress';
      addressLocality: string;
      addressCountry: string;
    };
  };
}

type Node = Record<string, unknown> & {
  '@type': string;
  itemListElement?: { item?: EventNode }[];
};

const ATTENDANCE = {
  in_person: 'https://schema.org/OfflineEventAttendanceMode',
  virtual: 'https://schema.org/OnlineEventAttendanceMode',
  hybrid: 'https://schema.org/MixedEventAttendanceMode',
} as const;

function eventNode(baseUrl: string, item: ListingItem): EventNode {
  const url = `${baseUrl}/event/${encodeURIComponent(item.id)}`;
  return {
    '@type': 'Event',
    name: item.title,
    url,
    startDate: item.startsAt,
    ...(item.endsAt ? { endDate: item.endsAt } : {}),
    eventAttendanceMode: ATTENDANCE[item.format],
    eventStatus: 'https://schema.org/EventScheduled',
    location:
      item.format === 'virtual' || !item.city
        ? { '@type': 'VirtualLocation', url }
        : {
            '@type': 'Place',
            name: item.city,
            address: {
              '@type': 'PostalAddress',
              addressLocality: item.city,
              addressCountry: 'CM',
            },
          },
  };
}

export function homeStructuredData(
  baseUrl: string,
  items: readonly ListingItem[],
  language: 'en' | 'fr',
): { '@context': string; '@graph': Node[] } {
  const organization: Node = {
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: 'Meyalo',
    url: `${baseUrl}/`,
    logo: `${baseUrl}/og-default.png`,
    areaServed: { '@type': 'Country', name: 'Cameroon' },
  };
  const website: Node = {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    name: 'Meyalo',
    url: `${baseUrl}/`,
    inLanguage: ['en', 'fr'],
    publisher: { '@id': `${baseUrl}/#organization` },
  };
  const graph: Node[] = [organization, website];
  if (items.length > 0) {
    graph.push({
      '@type': 'ItemList',
      inLanguage: language,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: eventNode(baseUrl, item),
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** JSON safe inside <script>: event titles come from the database, so no
 *  "<" may reach the page, or a title could end the script tag. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
