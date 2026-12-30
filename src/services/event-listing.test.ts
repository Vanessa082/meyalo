import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EventCardData } from '../types/event.type.ts';
import {
  buildRobots,
  buildSitemap,
  type ListingItem,
  matchesGoal,
  toListingItem,
  upcomingByDay,
} from './event-listing.ts';

function event(overrides: Partial<EventCardData> = {}): EventCardData {
  return {
    id: 'e1',
    slug: 'e1',
    title: 'DevFest Yaoundé',
    organizerName: 'GDG',
    eventType: 'Conference',
    primaryCategory: 'Conference',
    startsAt: '2026-11-21T07:30:00Z',
    timezone: 'Africa/Douala',
    format: 'hybrid',
    city: 'Yaounde',
    priceType: 'free',
    status: 'scheduled',
    topics: [],
    offers: [],
    languages: ['en'],
    description: 'Long text that does not belong in a list.',
    ...overrides,
  };
}

describe('list items', () => {
  it('keeps what a list needs and matches the launch city', () => {
    assert.deepEqual(toListingItem(event()), {
      id: 'e1',
      title: 'DevFest Yaoundé',
      startsAt: '2026-11-21T07:30:00Z',
      endsAt: null,
      timezone: 'Africa/Douala',
      format: 'hybrid',
      city: 'Yaounde',
      cityId: 'yaounde',
      category: 'Conference',
      offers: [],
      verificationState: null,
      registrationDeadline: null,
      coverImageUrl: null,
      coverImageAlt: null,
    });
  });

  it('keeps the card photo and its description when the event has one', () => {
    const item = toListingItem(
      event({
        coverImageUrl: 'https://example.supabase.co/storage/v1/cover-640.webp',
        coverImageAlt: 'Participants at laptops in a training room',
      }),
    );
    assert.equal(
      item.coverImageUrl,
      'https://example.supabase.co/storage/v1/cover-640.webp',
    );
    assert.equal(
      item.coverImageAlt,
      'Participants at laptops in a training room',
    );
  });

  it('keeps what the home page filters and labels by', () => {
    const item = toListingItem(
      event({
        offers: ['hiring', 'learning'],
        verificationState: 'organizer_confirmed',
        registrationDeadline: '2026-11-20T22:59:00Z',
      }),
    );
    assert.deepEqual(item.offers, ['hiring', 'learning']);
    assert.equal(item.verificationState, 'organizer_confirmed');
    assert.equal(item.registrationDeadline, '2026-11-20T22:59:00Z');
  });

  it('has no city id for online events or unknown places', () => {
    assert.equal(toListingItem(event({ format: 'virtual' })).cityId, null);
    assert.equal(toListingItem(event({ city: 'Atlantis' })).cityId, null);
  });
});

describe('matches goal', () => {
  const item = (offers: string[]) => toListingItem(event({ offers }));

  it('matches when an event offers what the goal needs', () => {
    assert.equal(matchesGoal(item(['hiring']), 'find_work'), true);
    assert.equal(matchesGoal(item(['pitching']), 'find_funding'), true);
  });

  it('does not match an event that offers something else', () => {
    assert.equal(matchesGoal(item(['learning']), 'find_work'), false);
    assert.equal(matchesGoal(item([]), 'learn_skills'), false);
  });

  it('never matches a goal that no offer represents', () => {
    assert.equal(matchesGoal(item(['learning']), 'stay_informed'), false);
  });

  it('treats a list from an older build without offers as matching nothing', () => {
    const old = {
      ...item(['hiring']),
      offers: undefined,
    } as unknown as ListingItem;
    assert.equal(matchesGoal(old, 'find_work'), false);
  });
});

describe('upcoming by day', () => {
  const item = (
    id: string,
    startsAt: string,
    endsAt: string | null = null,
  ): ListingItem => ({
    ...toListingItem(event({ id, startsAt, endsAt: endsAt ?? undefined })),
  });

  it('drops events that have started and groups the rest by local day', () => {
    const now = new Date('2026-11-21T08:00:00Z');
    const days = upcomingByDay(
      [
        item('started', '2026-11-21T07:30:00Z'),
        item('later-today', '2026-11-21T15:00:00Z'),
        item('tomorrow', '2026-11-22T09:00:00Z'),
      ],
      now,
      'Africa/Douala',
    );
    assert.deepEqual(
      days.map((d) => [d.date, d.items.map((i) => i.id)]),
      [
        ['2026-11-21', ['later-today']],
        ['2026-11-22', ['tomorrow']],
      ],
    );
  });
});

describe('sitemap and robots', () => {
  const BASE = 'https://meyalo.expo.app';

  it('lists the public pages, each city list and each event', () => {
    const xml = buildSitemap(BASE, { cityIds: ['douala'], eventIds: ['e1'] });
    for (const path of [
      '/',
      '/events/',
      '/events/douala',
      '/event/e1',
      '/how-we-verify',
      '/submit/',
    ]) {
      assert.ok(xml.includes(`<loc>${BASE}${path}</loc>`), path);
    }
    assert.ok(xml.startsWith('<?xml'));
    assert.equal(xml.includes('/plan/'), false);
  });

  it('escapes what XML would misread', () => {
    assert.ok(
      buildSitemap(BASE, { cityIds: [], eventIds: ['a&b'] }).includes(
        'a&amp;b',
      ),
    );
  });

  it('keeps private pages out of search and points to the sitemap', () => {
    const robots = buildRobots(BASE);
    for (const path of [
      '/plan/',
      '/console',
      '/sign-in',
      '/verify',
      '/privacy-settings',
    ]) {
      assert.ok(robots.includes(`Disallow: ${path}`), path);
    }
    assert.ok(robots.includes(`Sitemap: ${BASE}/sitemap.xml`));
  });
});
