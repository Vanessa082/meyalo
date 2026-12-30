import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import {
  BadgeCheck,
  CircleAlert,
  CircleCheck,
  MessageCircle,
  Sparkles,
  Target,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  Linking,
  Text as RNText,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { WelcomeBackdrop } from '@/components/onboarding/welcome-backdrop';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ForceDark } from '@/components/ui/force-dark';
import { Stack } from '@/components/ui/stack';
import { Text } from '@/components/ui/text';
import { QUICK_PICK_CITIES } from '@/config/discovery/cities';
import type { GoalId } from '@/config/discovery/goals';
import { publicEnv, publicUrl } from '@/config/env';
import { REGION } from '@/config/region';
import { SITE_LISTING } from '@/config/site-data';
import { useHasEnteredApp } from '@/hooks/use-discovery-profile';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/locale-provider';
import {
  type ListingItem,
  matchesGoal,
  upcomingByDay,
} from '@/services/event-listing';
import {
  buildTrustLabel,
  dateParts,
  formatEventDate,
} from '@/services/event-mapping';
import { whatsAppContactUrl } from '@/services/share';
import { homeStructuredData, jsonForScript } from '@/services/site-seo';
import { Radius, Spacing } from '@/theme';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { siteMark, sitePage } from './site-styles';

/** The goals a visitor can start from; labels are `goals.<id>`. */
const HOME_GOALS: readonly GoalId[] = [
  'find_work',
  'learn_skills',
  'find_funding',
  'meet_people',
];

const SHOWN = 8;

/**
 * The website home page (docs/product-decisions.md, Feature 20). One message,
 * checked before you go, then the checked events from the last build, which
 * the visitor can narrow to the goal they are working towards. Only published
 * events appear; with none the page says so. Always the light palette, so the
 * brand looks the same on every system. Static, no tracking, no cookies.
 */
export function WebHome() {
  const colors = useTheme();
  const router = useRouter();
  const i18n = useTranslation();
  const { t, language } = i18n;
  const { data: hasEntered } = useHasEnteredApp();
  const [goal, setGoal] = useState<GoalId | null>(null);

  const upcoming = upcomingByDay(SITE_LISTING, new Date(), REGION.timeZone)
    .flatMap((day) => day.items)
    .slice(0, SHOWN);
  const shown = goal
    ? upcoming.filter((item) => matchesGoal(item, goal))
    : upcoming;

  const contact = whatsAppContactUrl(
    publicEnv.contactWhatsApp,
    t('site.forwardMessage'),
  );
  const stores = [
    publicEnv.playStoreUrl
      ? { label: t('site.googlePlay'), url: publicEnv.playStoreUrl }
      : null,
    publicEnv.appStoreUrl
      ? { label: t('site.appStore'), url: publicEnv.appStoreUrl }
      : null,
  ].filter((store): store is { label: string; url: string } => store !== null);

  // Real places and the goals people pick, nothing else.
  const marquee = [
    ...QUICK_PICK_CITIES.map((city) => city.name),
    ...HOME_GOALS.map((id) => t(`goals.${id}`)),
  ];

  const canonical = publicUrl('/');
  const base = canonical ? canonical.replace(/\/$/, '') : null;

  return (
    <View
      {...sitePage}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <Head>
        <title>{t('site.homeTitle')}</title>
        <meta name="description" content={t('site.homeDescription')} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Meyalo" />
        <meta property="og:title" content={t('site.homeTitle')} />
        <meta property="og:description" content={t('site.homeDescription')} />
        <meta
          property="og:locale"
          content={language === 'fr' ? 'fr_FR' : 'en_GB'}
        />
        <meta name="twitter:card" content="summary_large_image" />
        {canonical ? <link rel="canonical" href={canonical} /> : null}
        {canonical ? <meta property="og:url" content={canonical} /> : null}
        {canonical ? (
          <meta property="og:image" content={`${canonical}og-default.png`} />
        ) : null}
        {base ? (
          <script type="application/ld+json">
            {jsonForScript(homeStructuredData(base, upcoming, language))}
          </script>
        ) : null}
      </Head>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View {...siteMark('shell')} style={styles.top}>
          <SiteHeader />

          <Stack gap="xl" style={styles.hero}>
            <Stack direction="row" gap="sm" align="center" wrap>
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
              <Text variant="headline">{t('site.heroBefore')}</Text>
            </Stack>
            <Text
              {...siteMark('mega')}
              variant="display"
              accessibilityRole="header"
              aria-level={1}
            >
              {/* Plain RN text inherits the headline's size and weight. */}
              <RNText style={{ color: colors.primary }}>
                {t('site.heroAccent')}
              </RNText>
              {` ${t('site.heroAfter')}`}
            </Text>
            <View {...siteMark('intro')}>
              <Text
                {...siteMark('lead')}
                variant="body"
                tone="secondary"
                style={styles.lead}
              >
                {t('site.heroLead')}
              </Text>
              <Stack direction="row" gap="md" wrap align="center">
                <Button
                  title={t('site.openApp')}
                  size="large"
                  onPress={() =>
                    router.push(
                      hasEntered ? '/(tabs)' : '/(onboarding)/welcome',
                    )
                  }
                />
                <Link href="/how-we-verify">
                  <Text
                    variant="callout"
                    style={[styles.tapTarget, { color: colors.textLink }]}
                  >
                    {t('site.checkedLink')}
                  </Text>
                </Link>
              </Stack>
            </View>
          </Stack>
        </View>

        {/* Licensed stock footage (BRAND.md): a band of its own, never under
            words, so it never reads as the person endorsing us. */}
        <View
          {...siteMark('band')}
          style={[styles.video, { backgroundColor: colors.surfaceSecondary }]}
        >
          <WelcomeBackdrop />
        </View>

        <ForceDark style={{ backgroundColor: colors.background }}>
          <View {...siteMark('marquee')} style={styles.marquee} aria-hidden>
            <View {...siteMark('track')} style={styles.track}>
              {/* Twice, so the strip loops without a gap at -50%. */}
              {[0, 1].map((copy) =>
                marquee.map((word) => (
                  <Stack
                    key={`${copy}-${word}`}
                    direction="row"
                    gap="xl"
                    align="center"
                  >
                    <Text variant="title2" style={styles.upper}>
                      {word}
                    </Text>
                    <View
                      style={[styles.dot, { backgroundColor: colors.primary }]}
                    />
                  </Stack>
                )),
              )}
            </View>
          </View>
        </ForceDark>

        <View>
          <View {...siteMark('shell')} style={styles.section}>
            <Stack gap="xs">
              <Text
                {...siteMark('big')}
                variant="display"
                accessibilityRole="header"
              >
                {t('site.thisWeek')}
              </Text>
              <Text variant="callout" tone="secondary" aria-live="polite">
                {t('site.matching', { count: shown.length })}
              </Text>
            </Stack>
            <Stack gap="sm">
              <Text variant="caption" tone="muted" style={styles.kicker}>
                {t('site.iWant')}
              </Text>
              <View role="radiogroup" style={styles.chips}>
                <Chip
                  label={t('site.goalAll')}
                  role="radio"
                  selected={goal === null}
                  onPress={() => setGoal(null)}
                />
                {HOME_GOALS.map((id) => (
                  <Chip
                    key={id}
                    label={t(`goals.${id}`)}
                    role="radio"
                    selected={goal === id}
                    onPress={() => setGoal(id)}
                  />
                ))}
              </View>
            </Stack>

            {shown.length > 0 ? (
              <View {...siteMark('grid', 'reveal')}>
                {shown.map((item) => (
                  <EventTile key={`${goal ?? 'all'}-${item.id}`} item={item} />
                ))}
              </View>
            ) : (
              <View
                style={[
                  styles.empty,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text variant="body" tone="secondary">
                  {upcoming.length === 0
                    ? t('site.noEvents')
                    : t('site.noMatch')}
                </Text>
              </View>
            )}

            <Link href="/events/">
              <Text variant="callout" style={{ color: colors.textLink }}>
                {t('site.allEvents')}
              </Text>
            </Link>
          </View>
        </View>

        <View style={{ backgroundColor: colors.primary }}>
          <View {...siteMark('shell')} style={styles.section}>
            <Stack gap="md" style={styles.narrow}>
              <Text
                {...siteMark('big')}
                variant="display"
                accessibilityRole="header"
                style={{ color: colors.onPrimary }}
              >
                {t('site.flyerTitle')}
              </Text>
              <Text variant="body" style={{ color: colors.onPrimary }}>
                {t('site.flyerBody')}
              </Text>
            </Stack>
            <View {...siteMark('pair', 'reveal')}>
              <Panel
                title={t('site.withoutTitle')}
                lines={[
                  t('site.without1'),
                  t('site.without2'),
                  t('site.without3'),
                ]}
                tone="warn"
              />
              <Panel
                title={t('site.withTitle')}
                lines={[t('site.with1'), t('site.with2'), t('site.with3')]}
                tone="ok"
              />
            </View>
          </View>
        </View>

        <View {...siteMark('shell')} style={styles.bottom}>
          <View {...siteMark('steps', 'reveal')}>
            <Step
              index="01"
              title={t('site.pointCheckedTitle')}
              body={t('site.checkedBody')}
            />
            <Step
              index="02"
              title={t('site.pointFreeTitle')}
              body={t('site.pointFreeBody')}
            />
            <Step
              index="03"
              title={t('site.pointPhoneTitle')}
              body={t('site.pointPhoneBody')}
            />
          </View>

          <Stack gap="xxl">
            <Text
              {...siteMark('big')}
              variant="display"
              accessibilityRole="header"
            >
              {t('site.featuresTitle')}
            </Text>
            <View {...siteMark('features', 'reveal')}>
              <Feature
                icon={Target}
                title={t('site.featGoalTitle')}
                body={t('site.featGoalBody')}
              />
              <Feature
                icon={Users}
                title={t('site.featFriendsTitle')}
                body={t('site.featFriendsBody')}
              />
              {/* Marked "coming soon" until the number or Channel is set,
                  so the page never promises a link that is not there. */}
              <Feature
                icon={MessageCircle}
                title={t('site.featWhatsAppTitle')}
                body={t('site.featWhatsAppBody')}
                soon={!contact && !publicEnv.whatsappChannelUrl}
              />
              <Feature
                icon={Sparkles}
                title={t('site.featAssistantTitle')}
                body={t('site.featAssistantBody')}
                soon
              />
            </View>
          </Stack>

          <ForceDark
            style={[styles.organisers, { backgroundColor: colors.background }]}
          >
            <Stack gap="sm" style={styles.organisersText}>
              <Text variant="title1" accessibilityRole="header">
                {t('site.closingTitle')}
              </Text>
              <Text variant="body" tone="secondary">
                {t('site.organizersBody')}
              </Text>
            </Stack>
            <Stack direction="row" gap="sm" wrap>
              <Button
                title={t('site.suggest')}
                onPress={() => router.push('/submit/')}
              />
              {contact ? (
                <Button
                  title={t('site.forwardWhatsApp')}
                  variant="outline"
                  icon={<MessageCircle size={18} color={colors.primary} />}
                  onPress={() => void Linking.openURL(contact)}
                />
              ) : null}
            </Stack>
          </ForceDark>

          <Stack gap="sm">
            <Text variant="headline" accessibilityRole="header">
              {t('site.getAppTitle')}
            </Text>
            {stores.length > 0 ? (
              <Stack direction="row" gap="sm" wrap>
                {stores.map((store) => (
                  <Button
                    key={store.label}
                    title={store.label}
                    variant="secondary"
                    onPress={() => void Linking.openURL(store.url)}
                  />
                ))}
              </Stack>
            ) : (
              <Text variant="callout" tone="muted">
                {t('site.storesSoon')}
              </Text>
            )}
            <Text variant="footnote" tone="muted">
              {t('site.webToo')}
            </Text>
          </Stack>

          <SiteFooter />
        </View>
      </ScrollView>
    </View>
  );
}

/** One checked event: the date is the picture (BRAND.md), the seal names who
 *  confirmed it, and the whole tile is a real <a> to the event page (a
 *  react-native-web View with href). Not Link asChild: it dropped the tile's
 *  styles. Hover and keyboard focus are styled in site-styles. */
function EventTile({ item }: { item: ListingItem }) {
  const colors = useTheme();
  const i18n = useTranslation();
  const { t } = i18n;
  const date = dateParts(item.startsAt, item.timezone, i18n);
  const deadline =
    item.registrationDeadline &&
    Date.parse(item.registrationDeadline) > Date.now()
      ? formatEventDate(item.registrationDeadline, item.timezone, i18n)
      : null;
  const organiser = item.verificationState === 'organizer_confirmed';
  // react-native-web renders `href` as an anchor; React Native's types do not
  // list it.
  const link = { href: `/event/${encodeURIComponent(item.id)}` } as object;

  return (
    <View
      {...link}
      {...siteMark('tile')}
      style={[
        styles.tile,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      {/* Only the organiser's own photo, with its rights recorded (011). */}
      {item.coverImageUrl ? (
        <Image
          source={{ uri: item.coverImageUrl }}
          alt={item.coverImageAlt ?? ''}
          style={styles.photo}
          contentFit="cover"
        />
      ) : null}
      <View style={styles.tileBody}>
        <View style={[styles.date, { borderRightColor: colors.borderSubtle }]}>
          <Text variant="title1" style={{ color: colors.primary }}>
            {date.day}
          </Text>
          <Text variant="caption" tone="muted">
            {date.month}
          </Text>
          <Text variant="caption" tone="muted">
            {date.weekday}
          </Text>
        </View>
        <Stack gap="xs" style={styles.grow}>
          <Text variant="headline">{item.title}</Text>
          <Text variant="footnote" tone="muted">
            {[
              item.format === 'virtual' ? t('eventCard.online') : item.city,
              item.category,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {deadline ? (
            <Text variant="footnote" style={{ color: colors.warningText }}>
              {t('site.closes', { date: deadline })}
            </Text>
          ) : null}
          {item.verificationState ? (
            <Stack direction="row" gap="xs" align="center">
              <BadgeCheck
                size={16}
                color={organiser ? colors.primary : colors.textSecondary}
              />
              <Text
                variant="footnote"
                style={{
                  color: organiser ? colors.primary : colors.textSecondary,
                }}
              >
                {buildTrustLabel(item.verificationState, i18n)}
              </Text>
            </Stack>
          ) : null}
        </Stack>
      </View>
    </View>
  );
}

/** Before and after: the same three worries, unanswered and answered. Status
 *  is carried by the icon and the words, not colour alone. */
function Panel({
  title,
  lines,
  tone,
}: {
  title: string;
  lines: string[];
  tone: 'warn' | 'ok';
}) {
  const colors = useTheme();
  const Icon = tone === 'ok' ? CircleCheck : CircleAlert;
  const iconColor = tone === 'ok' ? colors.primary : colors.textMuted;
  return (
    <View
      style={[
        styles.panel,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      <Text variant="caption" tone="muted" style={styles.kicker}>
        {title}
      </Text>
      {lines.map((line) => (
        <Stack key={line} direction="row" gap="md" align="flex-start">
          <Icon size={20} color={iconColor} />
          <Text variant="callout" style={styles.grow}>
            {line}
          </Text>
        </Stack>
      ))}
    </View>
  );
}

/** One thing Meyalo does. `soon` marks what is planned, not yet available. */
function Feature({
  icon: Icon,
  title,
  body,
  soon = false,
}: {
  icon: typeof Target;
  title: string;
  body: string;
  soon?: boolean;
}) {
  const colors = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={[
        styles.feature,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      <Stack direction="row" align="center" justify="space-between">
        <View
          style={[styles.featureIcon, { backgroundColor: colors.primarySoft }]}
        >
          <Icon size={22} color={colors.primary} />
        </View>
        {soon ? (
          <View
            style={[styles.soon, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Text variant="caption" tone="secondary">
              {t('site.soon')}
            </Text>
          </View>
        ) : null}
      </Stack>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="callout" tone="secondary">
        {body}
      </Text>
    </View>
  );
}

function Step({
  index,
  title,
  body,
}: {
  index: string;
  title: string;
  body: string;
}) {
  const colors = useTheme();
  return (
    <Stack gap="xs" style={[styles.step, { borderTopColor: colors.text }]}>
      <Text variant="caption" style={{ color: colors.primary }}>
        {index}
      </Text>
      <Text variant="title2" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="callout" tone="secondary">
        {body}
      </Text>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  top: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxxxl,
  },
  hero: {
    paddingTop: Spacing.xxxxxl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  lead: {
    maxWidth: 560,
  },
  // At least 44 px tall with the text's own line height (WCAG 2.5.8 asks 24).
  tapTarget: {
    paddingVertical: Spacing.md,
  },
  video: {
    width: '100%',
    overflow: 'hidden',
  },
  marquee: {
    paddingVertical: Spacing.xl,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xl,
  },
  upper: {
    textTransform: 'uppercase',
  },
  section: {
    paddingTop: Spacing.xxxxxl,
    paddingBottom: Spacing.xxxxxl,
    gap: Spacing.xxl,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tile: {
    borderWidth: 1,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  tileBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
  },
  date: {
    alignItems: 'center',
    minWidth: 56,
    paddingRight: Spacing.lg,
    borderRightWidth: 1,
  },
  grow: {
    flex: 1,
  },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.card,
    padding: Spacing.xxl,
  },
  bottom: {
    paddingTop: Spacing.xxxxxl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xxxxxl,
  },
  narrow: {
    maxWidth: 640,
  },
  panel: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xxl,
    gap: Spacing.lg,
  },
  feature: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xxl,
    gap: Spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soon: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  step: {
    borderTopWidth: 2,
    paddingTop: Spacing.lg,
  },
  // flex: 1 would mean flex-basis 0: the text never wraps the row and
  // shrinks beside the button instead. A real basis makes the row wrap
  // onto two lines on phones.
  organisersText: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 320,
  },
  organisers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.xxl,
    borderRadius: Radius.lg,
    padding: Spacing.xxxxl,
  },
});
