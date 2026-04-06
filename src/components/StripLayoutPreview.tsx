import type { StyleProp, ViewStyle } from 'react-native';
import { Image, StyleSheet, View } from 'react-native';

import { colors } from '../constants/colors';
import type { LayoutType } from '../types';

interface LayoutPreviewMeta {
  rows: number;
  cols: number;
  stripAspectRatio: number;
}

interface StripLayoutPreviewProps {
  layout: LayoutType;
  photoUris?: string[];
  size?: 'sm' | 'md' | 'lg' | 'xl';
  style?: StyleProp<ViewStyle>;
}

const LAYOUT_PREVIEW_META: Record<LayoutType, LayoutPreviewMeta> = {
  classic: { rows: 4, cols: 1, stripAspectRatio: 0.34 },
  duo: { rows: 2, cols: 1, stripAspectRatio: 0.5 },
  solo: { rows: 1, cols: 1, stripAspectRatio: 0.56 },
  grid: { rows: 2, cols: 2, stripAspectRatio: 0.9 },
  wide: { rows: 3, cols: 1, stripAspectRatio: 0.42 },
};

const LONG_EDGE_BY_SIZE: Record<NonNullable<StripLayoutPreviewProps['size']>, number> = {
  sm: 126,
  md: 172,
  lg: 236,
  xl: 320,
};

export function StripLayoutPreview({ layout, photoUris = [], size = 'md', style }: StripLayoutPreviewProps) {
  const preview = LAYOUT_PREVIEW_META[layout];
  const rows = Array.from({ length: preview.rows }, (_, rowIndex) => rowIndex);
  const cols = Array.from({ length: preview.cols }, (_, colIndex) => colIndex);
  const longEdge = LONG_EDGE_BY_SIZE[size];
  const dimensionStyle = preview.stripAspectRatio >= 1 ? { width: longEdge } : { height: longEdge };

  let photoIndex = 0;

  return (
    <View style={[styles.strip, dimensionStyle, { aspectRatio: preview.stripAspectRatio }, style]}>
      <View style={styles.stripChrome} />
      <View style={styles.stripGrid}>
        {rows.map((rowIndex) => (
          <View key={`${layout}-row-${rowIndex}`} style={styles.gridRow}>
            {cols.map((colIndex) => {
              const uri = photoUris[photoIndex];
              photoIndex += 1;

              return (
                <View key={`${layout}-cell-${rowIndex}-${colIndex}`} style={styles.gridCell}>
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={styles.cellImage}
                    />
                  ) : (
                    <View style={styles.cellPlaceholder} />
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={[styles.stripChrome, styles.stripChromeFooter]} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    alignSelf: 'center',
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(15,23,42,0.18)',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stripChrome: {
    backgroundColor: colors.bgSurface,
    height: '8%',
  },
  stripChromeFooter: {
    height: '12%',
  },
  stripGrid: {
    backgroundColor: '#F8FAFC',
    flex: 1,
    gap: 2,
    padding: 2,
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
  },
  gridCell: {
    borderColor: 'rgba(15,23,42,0.1)',
    borderRadius: 3,
    borderWidth: 1,
    flex: 1,
    overflow: 'hidden',
  },
  cellImage: {
    flex: 1,
    height: '100%',
    width: '100%',
  },
  cellPlaceholder: {
    backgroundColor: '#DCE3EB',
    flex: 1,
  },
});
