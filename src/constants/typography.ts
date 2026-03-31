export const typography = {
  family: {
    light: 'Poppins_300Light',
    regular: 'Poppins_400Regular',
    semibold: 'Poppins_600SemiBold',
    bold: 'Poppins_700Bold',
  },
  type: {
    display: { fontSize: 40, lineHeight: 48, fontWeight: '700' as const },
    heading1: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
    heading2: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const },
    heading3: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const },
    body: { fontSize: 16, lineHeight: 26, fontWeight: '400' as const },
    label: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
    labelSm: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
    caption: { fontSize: 12, lineHeight: 18, fontWeight: '300' as const },
    badge: { fontSize: 11, lineHeight: 16, fontWeight: '400' as const },
  },
} as const;
