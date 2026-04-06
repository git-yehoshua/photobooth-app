import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';

interface ScreenFrameProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  setupStep?: 1 | 2 | 3;
  maxWidth?: number;
}

export function ScreenFrame({ children, title, subtitle, setupStep, maxWidth }: ScreenFrameProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const resolvedMaxWidth = maxWidth ?? (width >= 900 ? 980 : 520);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.container, { maxWidth: resolvedMaxWidth }, isCompact ? styles.containerCompact : null]}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, isCompact ? styles.titleCompact : null]}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {setupStep ? <Text style={styles.setupLabel}>{t('setup.step', { current: setupStep })}</Text> : null}
        </View>
        <View style={styles.content}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.bgPrimary,
    flex: 1,
  },
  container: {
    backgroundColor: colors.bgPrimary,
    flex: 1,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    width: '100%',
  },
  containerCompact: {
    paddingHorizontal: spacing.md,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
  },
  titleCompact: {
    fontSize: 24,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
  },
  setupLabel: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  content: {
    flex: 1,
    gap: spacing.md,
  },
});
