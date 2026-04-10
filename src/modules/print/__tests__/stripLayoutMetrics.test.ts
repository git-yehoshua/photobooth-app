import { getStripLayoutMetrics, getStripPerforationOffsets } from '../stripLayoutMetrics';

describe('stripLayoutMetrics', () => {
  it('uses the same frame count as the selected layout', () => {
    const metrics = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'white',
      layout: 'classic',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });

    expect(metrics.framePlacements).toHaveLength(4);
    expect(metrics.rows).toBe(4);
    expect(metrics.cols).toBe(1);
  });

  it('responds to larger paper width with a wider strip', () => {
    const narrow = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'white',
      layout: 'classic',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });
    const wide = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'white',
      layout: 'classic',
      layoutScalePercent: 96,
      paperWidthMM: 80,
    });

    expect(wide.canvasWidth).toBeGreaterThan(narrow.canvasWidth);
    expect(wide.contentWidth).toBeGreaterThan(narrow.contentWidth);
    expect(wide.framePlacements[0]?.shellWidth ?? 0).toBeGreaterThan(narrow.framePlacements[0]?.shellWidth ?? 0);
  });

  it('shrinks the footer when there is no branding', () => {
    const withBranding = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'minimal',
      layout: 'duo',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });
    const withoutBranding = getStripLayoutMetrics({
      brandingLineCount: 0,
      framePreset: 'minimal',
      layout: 'duo',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });

    expect(withBranding.footerHeight).toBeGreaterThan(withoutBranding.footerHeight);
    expect(withBranding.footerStartY).toBeGreaterThan(withBranding.headerHeight);
  });

  it('centers content inside the paper canvas and supports horizontal offset', () => {
    const centered = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'white',
      layout: 'classic',
      layoutScalePercent: 92,
      paperWidthMM: 57,
    });
    const shifted = getStripLayoutMetrics({
      brandingLineCount: 2,
      framePreset: 'white',
      horizontalOffsetDots: 12,
      layout: 'classic',
      layoutScalePercent: 92,
      paperWidthMM: 57,
    });

    expect(centered.contentLeft).toBeGreaterThan(0);
    expect(shifted.contentLeft).toBeGreaterThan(centered.contentLeft);
    expect(centered.stripWidth).toBe(centered.canvasWidth);
  });

  it('adds top and bottom feed space to the final canvas height', () => {
    const defaultMetrics = getStripLayoutMetrics({
      brandingLineCount: 1,
      framePreset: 'minimal',
      layout: 'duo',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });
    const spacedMetrics = getStripLayoutMetrics({
      brandingLineCount: 1,
      bottomFeedDots: 24,
      framePreset: 'minimal',
      layout: 'duo',
      layoutScalePercent: 96,
      paperWidthMM: 57,
      topFeedDots: 12,
    });

    expect(spacedMetrics.canvasHeight).toBe(defaultMetrics.canvasHeight + 36);
    expect(spacedMetrics.contentTop).toBe(12);
  });

  it('adds rail and perforation data for film style', () => {
    const metrics = getStripLayoutMetrics({
      brandingLineCount: 1,
      framePreset: 'black',
      layout: 'wide',
      layoutScalePercent: 96,
      paperWidthMM: 57,
    });

    expect(metrics.railWidth).toBeGreaterThan(0);
    expect(metrics.perforation).not.toBeNull();
    expect(getStripPerforationOffsets(metrics).length).toBeGreaterThan(0);
  });
});
