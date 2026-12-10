/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    // Main text. A very dark navy instead of pure black, which is softer on the eyes.
    text: '#0F172A',
    // Less important text: captions, timestamps, hints.
    textSecondary: '#475569',

    // The main screen background.
    background: '#FFFFFF',
    // Cards, input boxes, list items: anything that sits "on top" of the background.
    backgroundElement: '#F1F5F9',
    // A pressed or selected item (for example, the active row in a list).
    backgroundSelected: '#E2E8F0',
    // Thin lines around cards and inputs, and dividers between rows.
    border: '#E2E8F0',

    // Brand color: main buttons, active tab icons, toggles.
    primary: '#0F766E',
    // Text or icons placed ON TOP of a primary-colored button.
    onPrimary: '#FFFFFF',
    // Text links like "Forgot password?".
    link: '#0F766E',

    // Status colors for messages like "Saved", "Low storage", "Delete account".
    success: '#15803D',
    warning: '#B45309',
    danger: '#DC2626',

    // Money: someone owes you (green), you owe someone (orange).
    owed: '#15803D',
    owe: '#C2410C',
  },
  dark: {
    text: '#F1F5F9',
    textSecondary: '#94A3B8',

    background: '#0F172A',
    backgroundElement: '#1E293B',
    backgroundSelected: '#334155',
    border: '#334155',

    // Same bold teal as light mode, so buttons look the same in both modes.
    primary: '#0F766E',
    onPrimary: '#FFFFFF',
    // A lighter teal for text links, so they're easy to read on the dark background.
    link: '#2DD4BF',

    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',

    owed: '#4ADE80',
    owe: '#FB923C',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
