export const colors = {
  bgPrimary: '#F4F6FA',
  bgCard: '#FFFFFF',
  bgSurface: '#E8EDF4',
  bgElevated: '#FFFFFF',
  accentMoon: '#1F2937',
  accentGlow: '#2563EB',
  accentSilver: '#64748B',
  accentPink: '#2563EB',
  accentStar: '#0EA5E9',
  textPrimary: '#0F172A',
  textMuted: '#475569',
  borderSubtle: 'rgba(15,23,42,0.14)',
  borderStrong: 'rgba(15,23,42,0.24)',
  error: '#B42318',
  success: '#15803D',
} as const;

export type ColorToken = keyof typeof colors;
