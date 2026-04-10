import type { FramePreset, LayoutType, PaperWidthMM } from '../../types';
import { resolveStripTheme, type StripTheme } from './stripThemes';

export interface FrameGridSpec {
  cols: number;
  rows: number;
  frames: number;
  aspectRatio: number;
}

export interface StripFramePlacement {
  index: number;
  row: number;
  col: number;
  shellX: number;
  shellY: number;
  shellWidth: number;
  shellHeight: number;
  photoX: number;
  photoY: number;
  photoWidth: number;
  photoHeight: number;
}

export interface StripPerforationMetrics {
  cellHeight: number;
  cellWidth: number;
  gap: number;
  inset: number;
  startY: number;
}

export interface StripDividerMetrics {
  xEnd: number;
  xStart: number;
  y: number;
}

export interface StripLayoutMetrics {
  canvasHeight: number;
  canvasWidth: number;
  cols: number;
  contentHeight: number;
  contentLeft: number;
  contentTop: number;
  contentWidth: number;
  footerHeight: number;
  footerStartY: number;
  framePlacements: StripFramePlacement[];
  frames: number;
  gap: number;
  gridSpec: FrameGridSpec;
  hasBranding: boolean;
  headerHeight: number;
  innerInset: number;
  outerPadding: number;
  paperWidthDots: number;
  paperWidthMM: PaperWidthMM;
  perforation: StripPerforationMetrics | null;
  railWidth: number;
  rows: number;
  signatureDivider: StripDividerMetrics | null;
  stripAspectRatio: number;
  stripHeight: number;
  stripWidth: number;
  theme: StripTheme;
}

interface GetStripLayoutMetricsOptions {
  bottomFeedDots?: number;
  brandingLineCount?: number;
  framePreset?: FramePreset;
  horizontalOffsetDots?: number;
  layout: LayoutType;
  layoutScalePercent?: number;
  paperWidthMM: PaperWidthMM;
  topFeedDots?: number;
}

export const PAPER_WIDTH_DOTS: Record<PaperWidthMM, number> = {
  57: 384,
  80: 576,
};

export const LAYOUT_SPEC: Record<LayoutType, FrameGridSpec> = {
  classic: { cols: 1, rows: 4, frames: 4, aspectRatio: 1.25 },
  duo: { cols: 1, rows: 2, frames: 2, aspectRatio: 1.25 },
  solo: { cols: 1, rows: 1, frames: 1, aspectRatio: 1.25 },
  grid: { cols: 2, rows: 2, frames: 4, aspectRatio: 1 },
  wide: { cols: 1, rows: 3, frames: 3, aspectRatio: 0.75 },
};

const MIN_FRAME_HEIGHT = 56;
const MIN_SCALE_PERCENT = 88;
const MAX_SCALE_PERCENT = 100;
const SCALE_STEP = 8;

function clampInt(value: number | undefined, min: number, max: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0;
  }

  return Math.max(min, Math.min(max, Math.round(value)));
}

export function clampLayoutScalePercent(value?: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 100;
  }

  return Math.max(MIN_SCALE_PERCENT, Math.min(MAX_SCALE_PERCENT, Math.round(value)));
}

function floorToStep(value: number, step: number): number {
  return Math.max(step, Math.floor(value / step) * step);
}

export function getStripPerforationOffsets(
  metrics: Pick<StripLayoutMetrics, 'contentHeight' | 'contentTop' | 'perforation'>
): number[] {
  if (!metrics.perforation) {
    return [];
  }

  const offsets: number[] = [];
  const { cellHeight, gap, startY } = metrics.perforation;
  const limit = metrics.contentTop + metrics.contentHeight - cellHeight - startY;

  for (let y = metrics.contentTop + startY; y < limit; y += cellHeight + gap) {
    offsets.push(y);
  }

  return offsets;
}

export function getStripLayoutMetrics({
  bottomFeedDots = 0,
  brandingLineCount = 0,
  framePreset = 'white',
  horizontalOffsetDots = 0,
  layout,
  layoutScalePercent,
  paperWidthMM,
  topFeedDots = 0,
}: GetStripLayoutMetricsOptions): StripLayoutMetrics {
  const theme = resolveStripTheme(framePreset);
  const gridSpec = LAYOUT_SPEC[layout];
  const paperWidthDots = PAPER_WIDTH_DOTS[paperWidthMM];
  const contentWidth = floorToStep((paperWidthDots * clampLayoutScalePercent(layoutScalePercent)) / 100, SCALE_STEP);
  const innerInset = theme.thermalOuterPadding + theme.thermalRailWidth;
  const usableWidth = Math.max(96, contentWidth - innerInset * 2);
  const frameWidth = Math.floor((usableWidth - theme.thermalGap * (gridSpec.cols - 1)) / gridSpec.cols);
  const frameHeight = Math.max(MIN_FRAME_HEIGHT, Math.floor(frameWidth * gridSpec.aspectRatio));
  const footerHeight = brandingLineCount > 0 ? theme.thermalFooterHeight : Math.floor(theme.thermalFooterHeight * 0.45);
  const contentHeight =
    theme.thermalHeaderHeight +
    theme.thermalOuterPadding +
    gridSpec.rows * frameHeight +
    theme.thermalGap * (gridSpec.rows - 1) +
    theme.thermalBottomPadding +
    footerHeight;
  const maxHorizontalShift = Math.max(0, Math.floor((paperWidthDots - contentWidth) / 2));
  const safeHorizontalOffsetDots = clampInt(horizontalOffsetDots, -maxHorizontalShift, maxHorizontalShift);
  const contentLeft = Math.max(0, Math.floor((paperWidthDots - contentWidth) / 2) + safeHorizontalOffsetDots);
  const contentTop = Math.max(0, clampInt(topFeedDots, 0, 80));
  const safeBottomFeedDots = Math.max(0, clampInt(bottomFeedDots, 0, 80));
  const canvasHeight = contentTop + contentHeight + safeBottomFeedDots;
  const framePlacements = Array.from({ length: gridSpec.frames }, (_, index) => {
    const row = Math.floor(index / gridSpec.cols);
    const col = index % gridSpec.cols;
    const shellX = contentLeft + innerInset + col * (frameWidth + theme.thermalGap);
    const shellY = contentTop + theme.thermalHeaderHeight + theme.thermalOuterPadding + row * (frameHeight + theme.thermalGap);

    return {
      index,
      row,
      col,
      shellX,
      shellY,
      shellWidth: frameWidth,
      shellHeight: frameHeight,
      photoX: shellX + theme.thermalCellBorderWidth,
      photoY: shellY + theme.thermalCellBorderWidth,
      photoWidth: Math.max(24, frameWidth - theme.thermalCellBorderWidth * 2),
      photoHeight: Math.max(24, frameHeight - theme.thermalCellBorderWidth * 2),
    };
  });

  const railCellWidth = Math.max(6, Math.floor(theme.thermalRailWidth * 0.45));
  const perforation =
    theme.thermalRailWidth > 0 && typeof theme.thermalPerforationColor === 'number'
      ? {
          cellWidth: railCellWidth,
          cellHeight: 5,
          gap: 7,
          inset: Math.max(3, Math.floor((theme.thermalRailWidth - railCellWidth) / 2)),
          startY: 6,
        }
      : null;

  const footerStartY = contentTop + contentHeight - footerHeight;

  return {
    canvasHeight,
    canvasWidth: paperWidthDots,
    cols: gridSpec.cols,
    contentHeight,
    contentLeft,
    contentTop,
    contentWidth,
    footerHeight,
    footerStartY,
    framePlacements,
    frames: gridSpec.frames,
    gap: theme.thermalGap,
    gridSpec,
    hasBranding: brandingLineCount > 0,
    headerHeight: theme.thermalHeaderHeight,
    innerInset,
    outerPadding: theme.thermalOuterPadding,
    paperWidthDots,
    paperWidthMM,
    perforation,
    railWidth: theme.thermalRailWidth,
    rows: gridSpec.rows,
    signatureDivider:
      theme.key === 'signature'
        ? {
            xEnd: contentLeft + contentWidth - theme.thermalOuterPadding - 10,
            xStart: contentLeft + theme.thermalOuterPadding + 10,
            y: footerStartY - 4,
          }
        : null,
    stripAspectRatio: paperWidthDots / canvasHeight,
    stripHeight: canvasHeight,
    stripWidth: paperWidthDots,
    theme,
  };
}
