// Cities and topics the assistant offers. A copy of the app's lists
// (src/config/discovery/cities.ts, topics.ts and the i18n topic labels),
// because an Edge Function cannot import from src/. The Node test
// src/services/whatsapp-conversation.test.ts fails if the copies drift.

export type Lang = 'en' | 'fr';

export interface CityChoice {
  id: string;
  name: string;
}

/** The launch cities. Ids are what the database matching function receives. */
export const CITY_CHOICES: readonly CityChoice[] = [
  { id: 'douala', name: 'Douala' },
  { id: 'yaounde', name: 'Yaoundé' },
  { id: 'buea', name: 'Buea' },
  { id: 'bamenda', name: 'Bamenda' },
];

/** Two choices that are not cities. Both match only online events, because
 *  no in-person event has these as its city. */
export const NO_CITY_IDS = ['online', 'other'] as const;

export interface Topic {
  id: string;
  /** The app's label (i18n `topics.<id>`). */
  label: Record<Lang, string>;
  /** A shorter list title when the label is longer than a list row allows. */
  title?: Partial<Record<Lang, string>>;
}

export const TOPICS: readonly Topic[] = [
  { id: 'technology', label: { en: 'Technology', fr: 'Technologie' } },
  {
    id: 'business',
    label: { en: 'Business & entrepreneurship', fr: 'Entrepreneuriat' },
    title: { en: 'Business' },
  },
  { id: 'careers', label: { en: 'Careers', fr: 'Carrière' } },
  { id: 'learning', label: { en: 'Learning & training', fr: 'Formation' } },
  { id: 'finance', label: { en: 'Finance', fr: 'Finance' } },
  { id: 'agriculture', label: { en: 'Agriculture', fr: 'Agriculture' } },
  { id: 'health', label: { en: 'Health', fr: 'Santé' } },
  {
    id: 'creative_media',
    label: { en: 'Creative & media', fr: 'Création & médias' },
  },
  { id: 'culture', label: { en: 'Culture', fr: 'Culture' } },
  { id: 'community', label: { en: 'Community', fr: 'Vie associative' } },
  {
    id: 'climate',
    label: { en: 'Climate & environment', fr: 'Climat & environnement' },
  },
  {
    id: 'public_policy',
    label: { en: 'Public policy', fr: 'Politiques publiques' },
  },
  {
    id: 'sport_wellbeing',
    label: { en: 'Sport & wellbeing', fr: 'Sport et bien-être' },
  },
];

export const MAX_TOPICS = 3;

export function cityName(id: string | null, lang: Lang): string {
  if (id === 'online') return lang === 'fr' ? 'En ligne' : 'Online';
  if (id === 'other') return lang === 'fr' ? 'Autre ville' : 'Another city';
  return CITY_CHOICES.find((city) => city.id === id)?.name ?? '—';
}

export function isCityChoice(id: string): boolean {
  return (
    CITY_CHOICES.some((city) => city.id === id) ||
    (NO_CITY_IDS as readonly string[]).includes(id)
  );
}

export function topicById(id: string): Topic | undefined {
  return TOPICS.find((topic) => topic.id === id);
}
