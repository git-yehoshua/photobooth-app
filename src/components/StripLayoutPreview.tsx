import type { StyleProp, ViewStyle } from 'react-native';
import { Image, StyleSheet, Text, View } from 'react-native';

import { resolveStripTheme } from '../modules/print/stripThemes';
import type { FramePreset, LayoutType } from '../types';

interface LayoutPreviewMeta {
  rows: number;
  cols: number;
  stripAspectRatio: number;
}

interface StripLayoutPreviewProps {
  brandingLines?: string[];
  framePreset?: FramePreset;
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

export function StripLayoutPreview({
  brandingLines = [],
  framePreset = 'white',
  layout,
  photoUris = [],
  size = 'md',
  style,
}: StripLayoutPreviewProps) {
  const preview = LAYOUT_PREVIEW_META[layout];
  const theme = resolveStripTheme(framePreset);
  const rows = Array.from({ length: preview.rows }, (_, rowIndex) => rowIndex);
  const cols = Array.from({ length: preview.cols }, (_, colIndex) => colIndex);
  const longEdge = LONG_EDGE_BY_SIZE[size];
  const dimensionStyle = preview.stripAspectRatio >= 1 ? { width: longEdge } : { height: longEdge };
  const footerFlex = theme.key === 'signature' ? 0.24 : theme.key === 'film' ? 0.14 : 0.16;
  const headerFlex = theme.key === 'film' ? 0.09 : 0.05;
  const perforationRows = Array.from({ length: 10 }, (_, index) => index);

  let photoIndex = 0;

  return (
    <View
      style={[
        styles.strip,
        dimensionStyle,
        { aspectRatio: preview.stripAspectRatio, backgroundColor: theme.previewBackgroundColor },
        style,
      ]}
    >
      {theme.key === 'film' ? (
        <>
          <View style={[styles.rail, styles.leftRail, { backgroundColor: theme.previewRailColor }]} pointerEvents="none">
            {perforationRows.map((row) => (
              <View key={`left-hole-${row}`} style={[styles.hole, { backgroundColor: theme.previewPerforationColor }]} />
            ))}
          </View>
          <View style={[styles.rail, styles.rightRail, { backgroundColor: theme.previewRailColor }]} pointerEvents="none">
            {perforationRows.map((row) => (
              <View key={`right-hole-${row}`} style={[styles.hole, { backgroundColor: theme.previewPerforationColor }]} />
            ))}
          </View>
        </>
      ) : null}

      <View style={[styles.stripChrome, { backgroundColor: theme.previewHeaderColor, flex: headerFlex }]} />
      <View style={styles.stripBody}>
        <View style={styles.stripGrid}>
          {rows.map((rowIndex) => (
            <View key={`${layout}-row-${rowIndex}`} style={styles.gridRow}>
              {cols.map((colIndex) => {
                const uri = photoUris[photoIndex];
                photoIndex += 1;

                return (
                  <View
                    key={`${layout}-cell-${rowIndex}-${colIndex}`}
                    style={[
                      styles.gridCell,
                      {
                        borderColor: theme.previewCellBorderColor,
                        borderWidth: theme.previewCellBorderWidth,
                      },
                    ]}
                  >
                    {uri ? <Image source={{ uri }} style={styles.cellImage} /> : <View style={styles.cellPlaceholder} />}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.footer, { backgroundColor: theme.previewFooterColor, flex: footerFlex }]}>
        {brandingLines.slice(0, 2).map((line, index) => (
          <Text
            key={`${line}-${index}`}
            numberOfLines={1}
            style={[
              styles.footerText,
              {
                color: theme.previewTextColor,
                fontSize: index === 0 && theme.key === 'signature' ? 13 : 10,
                fontWeight: index === 0 ? '700' : '500',
              },
            ]}
          >
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    alignSelf: 'center',
    borderColor: 'rgba(15,23,42,0.18)',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  stripChrome: {
    width: '100%',
  },
  stripBody: {
    flex: 1,
    paddingHorizontal: 6,
    paddingTop: 6,
  },
  stripGrid: {
    flex: 1,
    gap: 4,
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  gridCell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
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
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  footerText: {
    textAlign: 'center',
  },
  rail: {
    bottom: 0,
    justifyContent: 'space-evenly',
    position: 'absolute',
    top: 0,
    width: 14,
    zIndex: 2,
  },
  leftRail: {
    left: 0,
  },
  rightRail: {
    right: 0,
  },
  hole: {
    alignSelf: 'center',
    borderRadius: 2,
    height: 6,
    width: 6,
  },
});
