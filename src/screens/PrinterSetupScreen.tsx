import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { AdminStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { PaperWidthMM, PrinterTransportType } from '../types';

type Props = NativeStackScreenProps<AdminStackParamList, 'PrinterSetup'>;

const TRANSPORTS: PrinterTransportType[] = ['ble', 'wifi', 'usb'];
const PAPER_WIDTHS: PaperWidthMM[] = [57, 80];

export function PrinterSetupScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [printerConfig, setPrinterConfig] = useState(settingsStore.getSettings().printerConfig);

  const selectTransport = (transport: PrinterTransportType) => {
    const next = settingsStore.updateSettings({
      printerConfig: {
        ...printerConfig,
        transport,
      },
    });
    setPrinterConfig(next.printerConfig);
  };

  const selectPaper = (paperWidthMM: PaperWidthMM) => {
    const next = settingsStore.updateSettings({
      printerConfig: {
        ...printerConfig,
        paperWidthMM,
      },
    });
    setPrinterConfig(next.printerConfig);
  };

  return (
    <ScreenFrame subtitle="BLE, Wi-Fi, and USB settings scaffold" title={t('printerSetup.title')}>
      <View style={styles.group}>
        <Text style={styles.groupTitle}>Transport</Text>
        <View style={styles.row}>
          {TRANSPORTS.map((transport) => (
            <Pressable
              key={transport}
              onPress={() => selectTransport(transport)}
              style={[styles.chip, printerConfig.transport === transport && styles.selectedChip]}
            >
              <Text style={styles.chipLabel}>{transport.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupTitle}>Paper width</Text>
        <View style={styles.row}>
          {PAPER_WIDTHS.map((paper) => (
            <Pressable
              key={paper}
              onPress={() => selectPaper(paper)}
              style={[styles.chip, printerConfig.paperWidthMM === paper && styles.selectedChip]}
            >
              <Text style={styles.chipLabel}>{paper}mm</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} />
        <PrimaryButton label="Save & close" onPress={() => navigation.goBack()} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  groupTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  selectedChip: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  chipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
