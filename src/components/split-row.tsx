import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SplitRowProps = Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'keyboardType'> & {
  name: string;
  /** Shown beside the field, e.g. "₹", "%" or "shares". */
  unit: string;
  /** Position of the unit relative to the field. */
  unitBefore?: boolean;
  /** What this person ends up owing, once the split is complete. */
  owes?: string;
};

export function SplitRow({ name, unit, unitBefore, owes, ...input }: SplitRowProps) {
  const theme = useTheme();
  const unitText = (
    <ThemedText type="small" themeColor="textSecondary">
      {unit}
    </ThemedText>
  );

  return (
    <View style={styles.row}>
      <View style={styles.name}>
        <ThemedText type="default" numberOfLines={1}>
          {name}
        </ThemedText>
        {owes && (
          <ThemedText type="small" themeColor="textSecondary">
            owes {owes}
          </ThemedText>
        )}
      </View>
      {unitBefore && unitText}
      <TextInput
        accessibilityLabel={`${name} ${unit}`}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
        {...input}
      />
      {!unitBefore && unitText}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { flex: 1, gap: Spacing.half },
  input: { width: 96, minHeight: 44, borderRadius: Spacing.three, paddingHorizontal: Spacing.three, fontSize: 16, textAlign: 'right' },
});
