import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ListingItem } from './event-listing.ts';
import {
  homeStructuredData,
  jsonForScript,
  metaDescription,
} from './site-seo.ts';

const BASE = 'https://meyalo.expo.app';

function item(overrides: Partial<ListingItem> = {}): ListingItem {
  return {
    id: 'e1',
    title: 'Data analysis workshop',
    startsAt: '2026-11-14T08:00:00Z',
    endsAt: '2026-11-14T12:00:00Z',
    timezone: 'Africa/Douala',
    format: 'in_person',
    city: 'Douala',
    cityId: 'douala',
    category: 'Workshop',
    offers: ['learning'],
    verificationState: 'source_confirmed',
    registrationDeadline: null,
    ...overrides,
  };
}

describe('home structured data', () => {
  it('describes the organisation and the website', () => {
    const graph = homeStructuredData(BASE, [], 'en')['@graph'];
    const types = graph.map((node) => node['@type']);
    assert.ok(types.includes('Organization'));
    assert.ok(types.includes('WebSite'));
  });

  it('lists each event with its page, dates and place', () => {
    const graph = homeStructuredData(BASE, [item()], 'en')['@graph'];
    const list = graph.find((node) => node['@type'] === 'ItemList');
    const event = list?.itemListElement?.[0]?.item;
    assert.equal(event?.['@type'], 'Event');
    assert.equal(event?.url, `${BASE}/event/e1`);
    assert.equal(event?.startDate, '2026-11-14T08:00:00Z');
    assert.equal(event?.endDate, '2026-11-14T12:00:00Z');
    assert.equal(
      event?.eventAttendanceMode,
      'https://schema.org/OfflineEventAttendanceMode',
    );
    assert.equal(event?.location?.address?.addressLocality, 'Douala');
    assert.equal(event?.location?.address?.addressCountry, 'CM');
  });

  it('gives online events a virtual location instead of a city', () => {
    const graph = homeStructuredData(
      BASE,
      [item({ format: 'virtual', city: null, cityId: null })],
      'en',
    )['@graph'];
    const event = graph.find((node) => node['@type'] === 'ItemList')
      ?.itemListElement?.[0]?.item;
    assert.equal(
      event?.eventAttendanceMode,
      'https://schema.org/OnlineEventAttendanceMode',
    );
    assert.equal(event?.location?.['@type'], 'VirtualLocation');
  });

  it('has no event list when there are no events, rather than an empty one', () => {
    const graph = homeStructuredData(BASE, [], 'en')['@graph'];
    assert.equal(
      graph.some((node) => node['@type'] === 'ItemList'),
      false,
    );
  });
});

describe('json for a script tag', () => {
  it('cannot close the script tag, whatever an event title contains', () => {
    const out = jsonForScript({ name: '</script><script>alert(1)</script>' });
    assert.equal(out.includes('</script'), false);
    assert.equal(out.includes('<'), false);
    assert.deepEqual(JSON.parse(out), {
      name: '</script><script>alert(1)</script>',
    });
  });
});

describe('metaDescription', () => {
  it('keeps a short text as it is, on one line', () => {
    assert.equal(
      metaDescription('  Checked events\nin  Cameroon. '),
      'Checked events in Cameroon.',
    );
  });

  it('cuts a long text at a word, with an ellipsis, within 160 characters', () => {
    const text = 'word '.repeat(60);
    const out = metaDescription(text);
    assert.ok(out.length <= 160, String(out.length));
    assert.ok(out.endsWith('…'));
    assert.ok(!out.includes('wor…'));
  });

  it('cuts a single very long word hard rather than returning nothing', () => {
    const out = metaDescription('x'.repeat(300));
    assert.equal(out.length, 160);
    assert.ok(out.endsWith('…'));
  });
});
