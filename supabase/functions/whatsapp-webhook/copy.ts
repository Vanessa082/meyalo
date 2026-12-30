// Every word the assistant says, in French and English, and the commands it
// understands (spec FR5 to FR16). Button and row titles must fit Meta's
// limits (format.ts, LIMITS); the conversation tests check every reply.

import type { Lang } from './catalog.ts';

/** Changes whenever the notice text changes; stored with each consent. */
export const NOTICE_VERSION = 'wa-2026-12-30';

export const SITE = 'https://meyalo.expo.app';

export type Command =
  | 'stop'
  | 'help'
  | 'human'
  | 'menu'
  | 'events'
  | 'profile'
  | 'change';

const COMMANDS: Record<string, Command> = {
  stop: 'stop',
  arret: 'stop',
  arreter: 'stop',
  unsubscribe: 'stop',
  help: 'help',
  aide: 'help',
  human: 'human',
  humain: 'human',
  agent: 'human',
  person: 'human',
  personne: 'human',
  menu: 'menu',
  events: 'events',
  event: 'events',
  evenements: 'events',
  evenement: 'events',
  profile: 'profile',
  profil: 'profile',
  change: 'change',
  changer: 'change',
  modifier: 'change',
};

/** Lower case, no accents, no punctuation: "Arrêt !" becomes "arret". */
export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}

/** A command only when the whole message is the command word, so "please do
 *  not stop" never deletes anyone's profile. */
export function commandOf(text: string): Command | null {
  return COMMANDS[normalize(text)] ?? null;
}

export const COPY = {
  welcome:
    'Hello! Meyalo shares checked trainings, job fairs and scholarships in Cameroon.\n' +
    'Bonjour ! Meyalo partage des formations, salons de l’emploi et bourses vérifiés au Cameroun.\n\n' +
    'Choose your language / Choisissez votre langue.',
  nothingStored:
    'Nothing was stored about you.\nRien n’a été enregistré à votre sujet.',
  langButtons: [
    { id: 'lang:fr', title: 'Français' },
    { id: 'lang:en', title: 'English' },
  ],
  en: {
    languageName: 'English',
    // Draft from docs/whatsapp-assistant-research.md; a lawyer reviews it
    // before launch. Bump NOTICE_VERSION when it changes.
    notice:
      'Meyalo will store your city, language and chosen topics to send you matching events. ' +
      'Replies are automatic; type HUMAN to reach a person. ' +
      'Data is held by Meyalo (Supabase, EU) and passes through WhatsApp (Meta). ' +
      'You must be 18 or over. Type STOP at any time to delete everything.\n\n' +
      `Details: ${SITE}/privacy`,
    agree: 'I’m 18+, I agree',
    decline: 'No',
    goodbye: `No problem: nothing was saved. You can still browse checked events at ${SITE}`,
    askCity: 'Which city are you in?',
    cityButton: 'Choose a city',
    online: 'Online only',
    other: 'Another city',
    otherHint: 'Online events for now',
    askTopics: (chosen: number) =>
      chosen === 0
        ? 'Pick a topic you care about. You can choose up to 3, one at a time.'
        : `Saved (${chosen}/3). Pick another topic, or Done.`,
    topicsButton: 'Choose topics',
    moreTopics: 'More topics',
    back: 'Back',
    done: 'Done',
    menu: 'What would you like to do? Send EVENTS any time for upcoming checked events, or STOP to delete your data.',
    showEvents: 'Show events',
    changeChoices: 'Change choices',
    talkToPerson: 'Talk to a person',
    help:
      'Commands:\nEVENTS: upcoming checked events for you\nPROFILE: what Meyalo stores about you\n' +
      'CHANGE: pick your city and topics again\nHUMAN: reach a person\nSTOP: delete everything',
    human: (whatsapp: string | null, email: string | null) =>
      whatsapp || email
        ? `To reach a person at Meyalo:${whatsapp ? `\nWhatsApp: ${whatsapp}` : ''}${email ? `\nEmail: ${email}` : ''}`
        : `To reach a person at Meyalo, use the contact links at ${SITE}`,
    stopped:
      'Done: everything Meyalo stored about you is deleted. Send any message to start again.',
    profile: (language: string, city: string, topics: string, date: string) =>
      `Everything Meyalo stores about you:\nLanguage: ${language}\nCity: ${city}\nTopics: ${topics}\nAgreed on: ${date}\n\n` +
      'Type CHANGE to edit, or STOP to delete it all.',
    eventsTitle: 'Checked events for you:',
    more: 'All upcoming events:',
    noMatch:
      'No checked event matches your topics yet. New events are added every week.',
    allInCity: 'All in my city',
    changeTopics: 'Change topics',
    online_place: 'Online',
  },
  fr: {
    languageName: 'Français',
    notice:
      'Meyalo enregistrera votre ville, votre langue et vos thèmes pour vous envoyer des événements adaptés. ' +
      'Les réponses sont automatiques ; tapez HUMAIN pour parler à une personne. ' +
      'Données gérées par Meyalo (Supabase, UE) et transmises via WhatsApp (Meta). ' +
      'Vous devez avoir 18 ans ou plus. Tapez STOP à tout moment pour tout effacer.\n\n' +
      `Détails : ${SITE}/privacy`,
    agree: 'J’ai 18+, j’accepte',
    decline: 'Non',
    goodbye: `Pas de souci : rien n’a été enregistré. Vous pouvez voir les événements vérifiés sur ${SITE}`,
    askCity: 'Dans quelle ville êtes-vous ?',
    cityButton: 'Choisir une ville',
    online: 'En ligne uniquement',
    other: 'Une autre ville',
    otherHint: 'Événements en ligne pour l’instant',
    askTopics: (chosen: number) =>
      chosen === 0
        ? 'Choisissez un thème qui vous intéresse. Jusqu’à 3, un à la fois.'
        : `Enregistré (${chosen}/3). Choisissez un autre thème, ou Terminé.`,
    topicsButton: 'Choisir des thèmes',
    moreTopics: 'Plus de thèmes',
    back: 'Retour',
    done: 'Terminé',
    menu: 'Que voulez-vous faire ? Envoyez ÉVÉNEMENTS à tout moment pour les prochains événements vérifiés, ou STOP pour effacer vos données.',
    showEvents: 'Voir les événements',
    changeChoices: 'Modifier mes choix',
    talkToPerson: 'Parler à quelqu’un',
    help:
      'Commandes :\nÉVÉNEMENTS : les prochains événements vérifiés pour vous\nPROFIL : ce que Meyalo garde sur vous\n' +
      'MODIFIER : choisir à nouveau ville et thèmes\nHUMAIN : parler à une personne\nSTOP : tout effacer',
    human: (whatsapp: string | null, email: string | null) =>
      whatsapp || email
        ? `Pour parler à une personne chez Meyalo :${whatsapp ? `\nWhatsApp : ${whatsapp}` : ''}${email ? `\nE-mail : ${email}` : ''}`
        : `Pour parler à une personne chez Meyalo, utilisez les liens de contact sur ${SITE}`,
    stopped:
      'C’est fait : tout ce que Meyalo avait enregistré sur vous est supprimé. Envoyez un message pour recommencer.',
    profile: (language: string, city: string, topics: string, date: string) =>
      `Tout ce que Meyalo garde sur vous :\nLangue : ${language}\nVille : ${city}\nThèmes : ${topics}\nAccord donné le : ${date}\n\n` +
      'Tapez MODIFIER pour changer, ou STOP pour tout effacer.',
    eventsTitle: 'Événements vérifiés pour vous :',
    more: 'Tous les prochains événements :',
    noMatch:
      'Aucun événement vérifié ne correspond encore à vos thèmes. De nouveaux événements sont ajoutés chaque semaine.',
    allInCity: 'Tout dans ma ville',
    changeTopics: 'Changer de thèmes',
    online_place: 'En ligne',
  },
} as const;

export function t(lang: Lang) {
  return COPY[lang];
}
