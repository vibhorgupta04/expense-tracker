import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function ErrorText({ children }: { children?: string | null }) {
  const theme = useTheme();
  if (!children) return null;

  return (
    <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
      {children}
    </ThemedText>
  );
}
