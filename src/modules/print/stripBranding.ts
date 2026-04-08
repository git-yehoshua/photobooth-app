interface BuildStripBrandingLinesOptions {
  eventName?: string;
  showDateOnStrip?: boolean;
  showEventNameOnStrip?: boolean;
}

function sanitizeBrandLine(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 42);
}

export function buildStripBrandingLines(options: BuildStripBrandingLinesOptions): string[] {
  const lines: string[] = [];

  if (options.showEventNameOnStrip) {
    const eventName = sanitizeBrandLine(options.eventName ?? '');
    if (eventName) {
      lines.push(eventName.toUpperCase());
    }
  }

  if (options.showDateOnStrip) {
    lines.push(
      new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    );
  }

  return lines;
}
