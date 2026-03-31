import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';

interface ScreenFrameProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  setupStep?: 1 | 2 | 3;
}

export function ScreenFrame({ children, title, subtitle, setupStep }: ScreenFrameProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <View style={[styles.container, isCompact ? styles.containerCompact : null]}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, isCompact ? styles.titleCompact : null]}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {setupStep ? <Text style={styles.setupLabel}>Setup {setupStep} of 3</Text> : null}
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
    overflow: 'hidden',
  },
  orb: {
    backgroundColor: colors.accentGlow,
    borderRadius: 999,
    opacity: 0.08,
    position: 'absolute',
  },
  orbTop: {
    height: 260,
    right: -80,
    top: -90,
    width: 260,
  },
  orbBottom: {
    bottom: -120,
    height: 320,
    left: -110,
    width: 320,
  },
  container: {
    backgroundColor: colors.bgPrimary,
    maxWidth: 520,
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
