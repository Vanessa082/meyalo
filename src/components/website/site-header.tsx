import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BrandLogo } from '@/components/ui/brand-logo';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n/locale-provider';
import { Spacing } from '@/theme';
import { siteMark } from './site-styles';

/** Folder pages end in a slash: EAS Hosting answers 404 without it. */
const NAV = [
  ['site.footerEvents', '/events/'],
  ['site.footerHowWeVerify', '/how-we-verify'],
  ['site.footerSuggest', '/submit/'],
] as const;

/** The website header: the logo (a link home), the main pages on wider
 *  screens (site-styles hides them on phones) and the language switch. */
export function SiteHeader() {
  const colors = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Link href="/" aria-label="Meyalo">
        <BrandLogo variant="horizontal" size="md" />
      </Link>
      <View style={styles.end}>
        <View {...siteMark('nav')} role="navigation" style={styles.nav}>
          {NAV.map(([label, href]) => (
            <Link key={href} href={href}>
              <Text variant="callout" style={{ color: colors.textSecondary }}>
                {t(label)}
              </Text>
            </Link>
          ))}
        </View>
        <LanguageToggle />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxl,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxl,
  },
});
