export const colors = {
  bgPrimary: '#0A0B14',
  bgCard: '#13152B',
  bgSurface: '#1C1F3A',
  accentMoon: '#C8D6F5',
  accentGlow: '#8FA8E8',
  accentSilver: '#A0AAC0',
  accentPink: '#E8A0C0',
  accentStar: '#F5E6B0',
  textPrimary: '#F0F2FF',
  textMuted: '#8A93B8',
  error: '#E07080',
  success: '#80C8A8',
} as const;

export type ColorToken = keyof typeof colors;
