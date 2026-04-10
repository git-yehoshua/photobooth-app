import type { StyleProp, ViewStyle } from 'react-native';
import { Image, StyleSheet, Text, View } from 'react-native';

import { resolveStripTheme } from '../modules/print/stripThemes';
import { settingsStore } from '../modules/settings/SettingsStore';
import { getStripLayoutMetrics, getStripPerforationOffsets } from '../modules/print/stripLayoutMetrics';
import type { FramePreset, LayoutType, PaperWidthMM } from '../types';

interface StripLayoutPreviewProps {
  brandingLines?: string[];
  displayMode?: 'print' | 'schematic';
  framePreset?: FramePreset;
  layout: LayoutType;
  layoutScalePercent?: number;
  longEdge?: number;
  paperWidthMM?: PaperWidthMM;
  photoUris?: string[];
  size?: 'sm' | 'md' | 'lg' | 'xl';
  style?: StyleProp<ViewStyle>;
}

const LONG_EDGE_BY_SIZE: Record<NonNullable<StripLayoutPreviewProps['size']>, number> = {
  sm: 126,
  md: 172,
  lg: 236,
  xl: 320,
};

const SCHEMATIC_META: Record<
  LayoutType,
  {
    cols: number;
    rows: number;
    stripAspectRatio: number;
  }
> = {
  classic: { rows: 4, cols: 1, stripAspectRatio: 0.34 },
  duo: { rows: 2, cols: 1, stripAspectRatio: 0.5 },
  solo: { rows: 1, cols: 1, stripAspectRatio: 0.56 },
  grid: { rows: 2, cols: 2, stripAspectRatio: 0.9 },
  wide: { rows: 3, cols: 1, stripAspectRatio: 0.42 },
};

export function StripLayoutPreview({
  brandingLines = [],
  displayMode = 'print',
  framePreset = 'white',
  layout,
  layoutScalePercent,
  longEdge,
  paperWidthMM,
  photoUris = [],
  size = 'md',
  style,
}: StripLayoutPreviewProps) {
  const resolvedLongEdge = longEdge ?? LONG_EDGE_BY_SIZE[size];

  if (displayMode === 'schematic') {
    const preview = SCHEMATIC_META[layout];
    const theme = resolveStripTheme(framePreset);
    const rows = Array.from({ length: preview.rows }, (_, rowIndex) => rowIndex);
    const cols = Array.from({ length: preview.cols }, (_, colIndex) => colIndex);
    const dimensionStyle =
      preview.stripAspectRatio >= 1 ? { width: resolvedLongEdge } : { height: resolvedLongEdge };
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
            <View style={[styles.schematicRail, styles.leftRail, { backgroundColor: theme.previewRailColor }]} pointerEvents="none">
              {perforationRows.map((row) => (
                <View
                  key={`left-hole-${row}`}
                  style={[styles.schematicHole, { backgroundColor: theme.previewPerforationColor }]}
                />
              ))}
            </View>
            <View style={[styles.schematicRail, styles.rightRailSchematic, { backgroundColor: theme.previewRailColor }]} pointerEvents="none">
              {perforationRows.map((row) => (
                <View
                  key={`right-hole-${row}`}
                  style={[styles.schematicHole, { backgroundColor: theme.previewPerforationColor }]}
                />
              ))}
            </View>
          </>
        ) : null}

        <View style={[styles.schematicHeader, { backgroundColor: theme.previewHeaderColor, flex: headerFlex }]} />
        <View style={styles.schematicBody}>
          <View style={styles.schematicGrid}>
            {rows.map((rowIndex) => (
              <View key={`${layout}-row-${rowIndex}`} style={styles.schematicGridRow}>
                {cols.map((colIndex) => {
                  const uri = photoUris[photoIndex];
                  photoIndex += 1;

                  return (
                    <View
                      key={`${layout}-cell-${rowIndex}-${colIndex}`}
                      style={[
                        styles.schematicGridCell,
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
        <View style={[styles.schematicFooter, { backgroundColor: theme.previewFooterColor, flex: footerFlex }]}>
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

  const settings = settingsStore.getSettings();
  const resolvedPaperWidthMM = paperWidthMM ?? settings.printerConfig.paperWidthMM;
  const resolvedLayoutScalePercent = layoutScalePercent ?? settings.printerConfig.layoutScalePercent;
  const metrics = getStripLayoutMetrics({
    brandingLineCount: brandingLines.length,
    bottomFeedDots: settings.printerConfig.bottomFeedDots,
    framePreset,
    horizontalOffsetDots: settings.printerConfig.horizontalOffsetDots,
    layout,
    layoutScalePercent: resolvedLayoutScalePercent,
    paperWidthMM: resolvedPaperWidthMM,
    topFeedDots: settings.printerConfig.topFeedDots,
  });
  const displayWidth = metrics.stripAspectRatio >= 1 ? resolvedLongEdge : Math.round(resolvedLongEdge * metrics.stripAspectRatio);
  const displayHeight = metrics.stripAspectRatio >= 1 ? Math.round(resolvedLongEdge / metrics.stripAspectRatio) : resolvedLongEdge;
  const scale = displayWidth / metrics.stripWidth;
  const scaledFooterHeight = Math.max(18, Math.round(metrics.footerHeight * scale));
  const footerFontSizes = brandingLines.slice(0, 2).map((_, index) =>
    Math.max(9, Math.min(14, Math.round((index === 0 && metrics.theme.key === 'signature' ? 12 : 9) * scale * 1.15)))
  );
  const footerTextBlockHeight =
    footerFontSizes.reduce((total, fontSize, index) => total + fontSize + (index < footerFontSizes.length - 1 ? 4 : 0), 0) +
    (brandingLines.length > 0 ? 10 : 0);
  const footerHeight = Math.max(scaledFooterHeight, footerTextBlockHeight);
  const footerTop = Math.max(0, Math.round(metrics.footerStartY * scale) - Math.max(0, footerHeight - scaledFooterHeight));
  const headerHeight = Math.max(6, Math.round(metrics.headerHeight * scale));
  const railWidth = Math.round(metrics.railWidth * scale);
  const perforationOffsets = getStripPerforationOffsets(metrics);

  return (
    <View
      style={[
        styles.strip,
        {
          backgroundColor: metrics.theme.previewBackgroundColor,
          height: displayHeight,
          width: displayWidth,
        },
        style,
      ]}
    >
      {metrics.theme.key === 'film' && railWidth > 0 ? (
        <>
          <View
            style={[
              styles.rail,
              styles.leftRail,
              {
                backgroundColor: metrics.theme.previewRailColor,
                height: Math.round(metrics.contentHeight * scale),
                left: Math.round(metrics.contentLeft * scale),
                top: Math.round(metrics.contentTop * scale),
                width: railWidth,
              },
            ]}
          >
            {perforationOffsets.map((offsetY) => (
              <View
                key={`left-hole-${offsetY}`}
                style={[
                  styles.hole,
                  {
                    backgroundColor: metrics.theme.previewPerforationColor,
                    borderRadius: Math.max(1, Math.round((metrics.perforation?.cellHeight ?? 4) * scale * 0.35)),
                    height: Math.max(3, Math.round((metrics.perforation?.cellHeight ?? 4) * scale)),
                    left: Math.round((metrics.perforation?.inset ?? 0) * scale),
                    top: Math.round((offsetY - metrics.contentTop) * scale),
                    width: Math.max(3, Math.round((metrics.perforation?.cellWidth ?? 4) * scale)),
                  },
                ]}
              />
            ))}
          </View>
          <View
            style={[
              styles.rail,
              styles.rightRail,
              {
                backgroundColor: metrics.theme.previewRailColor,
                height: Math.round(metrics.contentHeight * scale),
                left: Math.round((metrics.contentLeft + metrics.contentWidth - metrics.railWidth) * scale),
                top: Math.round(metrics.contentTop * scale),
                width: railWidth,
              },
            ]}
          >
            {perforationOffsets.map((offsetY) => (
              <View
                key={`right-hole-${offsetY}`}
                style={[
                  styles.hole,
                  {
                    backgroundColor: metrics.theme.previewPerforationColor,
                    borderRadius: Math.max(1, Math.round((metrics.perforation?.cellHeight ?? 4) * scale * 0.35)),
                    height: Math.max(3, Math.round((metrics.perforation?.cellHeight ?? 4) * scale)),
                    left: Math.round((metrics.perforation?.inset ?? 0) * scale),
                    top: Math.round((offsetY - metrics.contentTop) * scale),
                    width: Math.max(3, Math.round((metrics.perforation?.cellWidth ?? 4) * scale)),
                  },
                ]}
              />
            ))}
          </View>
        </>
      ) : null}

      <View
        style={[
          styles.header,
          {
            backgroundColor: metrics.theme.previewHeaderColor,
            height: headerHeight,
            left: Math.round(metrics.contentLeft * scale),
            top: Math.round(metrics.contentTop * scale),
            width: Math.round(metrics.contentWidth * scale),
          },
        ]}
      />

      {metrics.signatureDivider ? (
        <View
          style={[
            styles.signatureDivider,
            {
              backgroundColor: metrics.theme.previewCellBorderColor,
              height: Math.max(1, Math.round(scale)),
              left: Math.round(metrics.signatureDivider.xStart * scale),
              top: Math.round(metrics.signatureDivider.y * scale),
              width: Math.max(12, Math.round((metrics.signatureDivider.xEnd - metrics.signatureDivider.xStart) * scale)),
            },
          ]}
        />
      ) : null}

      {metrics.framePlacements.map((placement, index) => {
        const uri = photoUris[index];
        const previewBorderWidth = Math.max(
          metrics.theme.previewCellBorderWidth,
          Math.round(metrics.theme.thermalCellBorderWidth * scale)
        );

        return (
          <View
            key={`${layout}-frame-${placement.index}`}
            style={[
              styles.frameShell,
              {
                borderColor: metrics.theme.previewCellBorderColor,
                borderRadius: Math.max(4, Math.round(placement.shellWidth * scale * 0.04)),
                borderWidth: previewBorderWidth,
                height: Math.round(placement.shellHeight * scale),
                left: Math.round(placement.shellX * scale),
                top: Math.round(placement.shellY * scale),
                width: Math.round(placement.shellWidth * scale),
              },
            ]}
          >
            {uri ? (
              <Image
                resizeMode="cover"
                source={{ uri }}
                style={[
                  styles.cellImage,
                  {
                    height: Math.round(placement.photoHeight * scale),
                    width: Math.round(placement.photoWidth * scale),
                  },
                ]}
              />
            ) : (
              <View style={styles.cellPlaceholder} />
            )}
          </View>
        );
      })}

      <View
        style={[
          styles.footer,
          {
            backgroundColor: metrics.theme.previewFooterColor,
            height: footerHeight,
            left: Math.round(metrics.contentLeft * scale),
            top: footerTop,
            width: Math.round(metrics.contentWidth * scale),
          },
        ]}
      >
        {brandingLines.slice(0, 2).map((line, index) => (
          <Text
            key={`${line}-${index}`}
            numberOfLines={1}
            style={[
              styles.footerText,
              {
                color: metrics.theme.previewTextColor,
                fontSize: footerFontSizes[index] ?? 9,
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
  schematicHeader: {
    width: '100%',
  },
  schematicBody: {
    flex: 1,
    paddingHorizontal: 6,
    paddingTop: 6,
  },
  schematicGrid: {
    flex: 1,
    gap: 4,
  },
  schematicGridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  schematicGridCell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    flex: 1,
    overflow: 'hidden',
  },
  schematicFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  schematicRail: {
    bottom: 0,
    justifyContent: 'space-evenly',
    position: 'absolute',
    top: 0,
    width: 14,
    zIndex: 2,
  },
  rightRailSchematic: {
    right: 0,
  },
  schematicHole: {
    alignSelf: 'center',
    borderRadius: 2,
    height: 6,
    width: 6,
  },
  header: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  signatureDivider: {
    position: 'absolute',
  },
  frameShell: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'absolute',
  },
  cellImage: {
    height: '100%',
    width: '100%',
  },
  cellPlaceholder: {
    backgroundColor: '#DCE3EB',
    flex: 1,
    width: '100%',
  },
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: 8,
    position: 'absolute',
    right: 0,
  },
  footerText: {
    textAlign: 'center',
  },
  rail: {
    position: 'absolute',
    zIndex: 2,
  },
  leftRail: {
    left: 0,
  },
  rightRail: {
    right: 'auto',
  },
  hole: {
    position: 'absolute',
  },
});
