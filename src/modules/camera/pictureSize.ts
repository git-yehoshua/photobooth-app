interface ParsedPictureSize {
  area: number;
  longEdge: number;
  raw: string;
}

const TARGET_LONG_EDGE = 1920;
const MIN_LONG_EDGE = 1280;

function parsePictureSize(value: string): ParsedPictureSize | null {
  const match = /^(\d+)x(\d+)$/i.exec(value.trim());
  if (!match) {
    return null;
  }

  const width = Number.parseInt(match[1], 10);
  const height = Number.parseInt(match[2], 10);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  return {
    area: width * height,
    longEdge: Math.max(width, height),
    raw: value,
  };
}

export function chooseBalancedPictureSize(sizes: string[]): string | undefined {
  const parsed = sizes
    .map(parsePictureSize)
    .filter((value): value is ParsedPictureSize => value !== null)
    .sort((a, b) => a.area - b.area);

  if (parsed.length === 0) {
    return undefined;
  }

  const balanced = parsed
    .filter((size) => size.longEdge >= MIN_LONG_EDGE)
    .sort((a, b) => {
      const longEdgeDelta = Math.abs(a.longEdge - TARGET_LONG_EDGE) - Math.abs(b.longEdge - TARGET_LONG_EDGE);
      if (longEdgeDelta !== 0) {
        return longEdgeDelta;
      }

      return a.area - b.area;
    })[0];

  if (balanced) {
    return balanced.raw;
  }

  return parsed[parsed.length - 1]?.raw;
}
