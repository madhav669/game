/**
 * Neon Bastion Design System
 * Extracted from design/neon_bastion/DESIGN.md
 * Dark Cyberpunk Neon theme
 */

export const Colors = {
  // Background & Surface
  background: '#0B0E14',        // Obsidian Dark
  surface: '#141923',           // Dark Slate cards
  surfaceDim: '#10131A',
  surfaceBright: '#363940',
  surfaceContainerLowest: '#0B0E14',
  surfaceContainerLow: '#191C22',
  surfaceContainer: '#1D2026',
  surfaceContainerHigh: '#272A31',
  surfaceContainerHighest: '#32353C',

  // Aliases for backward compatibility
  bg: '#0B0E14',
  text: '#E1E2EB',
  textMuted: '#B9CACB',
  border: '#849495',

  // Primary Accents
  primary: '#00F0FF',           // Electric Cyan - Core/Player/CTA
  primaryContainer: '#00DBE9',
  onPrimary: '#00363A',
  onPrimaryContainer: '#006970',

  // Secondary Accents
  secondary: '#FF007F',         // Neon Magenta - Enemies/Danger
  secondaryContainer: '#FF4A8D',
  onSecondary: '#65002E',
  onSecondaryContainer: '#590028',

  // Tertiary / Reward Accents
  tertiary: '#FFB800',          // Cyber Amber - Currency/Rewards
  tertiaryContainer: '#FFD386',
  onTertiary: '#412D00',
  onTertiaryContainer: '#7D5800',

  // Reward specific (aliases)
  shard: '#FFB800',             // Shard currency
  gem: '#00F0FF',               // Gem currency (cyan)

  // Extended Semantic Accents
  neonPurple: '#9D4EDD',        // Special abilities, tech unlocks
  emeraldGreen: '#00E676',      // Ad-boost rewards, health regen, confirmations

  // Text & Borders
  onSurface: '#E1E2EB',         // Primary text
  onSurfaceVariant: '#B9CACB',  // Secondary labels
  outline: '#849495',           // Borders inactive
  outlineVariant: '#3B494B',    // Borders subtle
  borderNeon: 'rgba(0, 240, 255, 0.2)', // 1px neon border inactive
  borderNeonActive: '#00F0FF',  // 1px neon border active + glow

  // Status
  error: '#FFB4AB',
  errorContainer: '#93000A',
  onError: '#690005',
  warning: '#FFB800',
  success: '#00E676',

  // Glassmorphism
  glassBg: 'rgba(19, 24, 36, 0.72)',
  glassBorder: 'rgba(148, 163, 184, 0.2)',
} as const;

export const Typography = {
  // Headlines - Space Grotesk
  headlineLg: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 32,
    fontWeight: '700' as const,
    lineHeight: 38,
    letterSpacing: -0.64,
  },
  headlineMd: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 30,
    letterSpacing: -0.24,
  },
  headlineSm: {
    fontFamily: 'SpaceGrotesk_600SemiBold',
    fontSize: 18,
    fontWeight: '600' as const,
    lineHeight: 24,
    letterSpacing: 0,
  },

  // h2 heading
  h2: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 20,
    fontWeight: '700' as const,
    lineHeight: 28,
    letterSpacing: -0.4,
  },

  // h3 heading
  h3: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 18,
    fontWeight: '700' as const,
    lineHeight: 24,
    letterSpacing: -0.24,
  },

  // Body - Inter
  bodyLg: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    fontWeight: '500' as const,
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodyMd: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
    letterSpacing: 0,
  },
  bodySm: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
    letterSpacing: 0.12,
  },

  // HUD & Labels - JetBrains Mono (tabular nums)
  hudCounterLg: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 22,
    fontWeight: '700' as const,
    lineHeight: 26,
    letterSpacing: 0.44,
  },
  hudCounterMd: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 16,
    fontWeight: '700' as const,
    lineHeight: 20,
    letterSpacing: 0.32,
  },
  labelLg: {
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 13,
    fontWeight: '600' as const,
    lineHeight: 16,
    letterSpacing: 0.78,
    textTransform: 'uppercase' as const,
  },
  labelSm: {
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 11,
    fontWeight: '600' as const,
    lineHeight: 14,
    letterSpacing: 0.88,
    textTransform: 'uppercase' as const,
  },
  labelMd: {
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 12,
    fontWeight: '600' as const,
    lineHeight: 16,
    letterSpacing: 0.96,
    textTransform: 'uppercase' as const,
  },
} as const;

export const Spacing = {
  gutter: 12,      // 0.75rem
  margin: 16,      // 1rem
  xs: 4,           // 0.25rem
  sm: 8,           // 0.5rem
  md: 12,          // 0.75rem
  lg: 16,          // 1rem
  xl: 24,          // 1.5rem
} as const;

export const BorderRadius = {
  sm: 4,           // 0.25rem
  DEFAULT: 8,      // 0.5rem
  md: 12,          // 0.75rem
  lg: 16,          // 1rem
  xl: 24,          // 1.5rem
  full: 9999,      // pill
} as const;

export const Shadow = {
  // Neon glow hierarchy
  neonGlow: (color: string, intensity: number = 0.35) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: intensity,
    shadowRadius: 12,
    elevation: 0,
  }),
  neonGlowStrong: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 0,
  }),
  // Glassmorphism
  glass: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const Layout = {
  // Vertical 9:16 mobile viewport ratios
  topHUDZone: 0.12,      // 12% - wave progress, currency, pause
  playfieldZone: 0.70,   // 70% - central gameplay
  bottomActionDock: 0.18, // 18% - turret build, abilities, ad-boost
} as const;

export const ZIndex = {
  gameCanvas: 0,
  hudOverlay: 10,
  floatingMenus: 20,
  modals: 100,
  toasts: 200,
  forceUpdate: 1000,
} as const;

export const Theme = {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadow,
  Layout,
  ZIndex,
} as const;

export type Theme = typeof Theme;