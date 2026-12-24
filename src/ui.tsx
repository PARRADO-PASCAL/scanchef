import { Pressable, StyleSheet, Text, View } from 'react-native';

export const colors = {
  ink: '#1f2a24',
  muted: '#66706a',
  green: '#1f6f43',
  forest: '#17553a',
  pale: '#e3f0e8',
  cream: '#f8f4ec',
  card: '#ffffff',
  line: '#e8e1d3',
  orange: '#f28c28',
  alert: '#a3261b',
  blush: '#fbeae6',
};

/** A raised white block on the cream background. */
export const card = {
  backgroundColor: colors.card,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.line,
  padding: 12,
} as const;

export function Button(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  icon?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [
        styles.button,
        props.secondary && styles.secondary,
        pressed && styles.pressed,
        props.disabled && styles.dimmed,
      ]}
    >
      <Text style={[styles.text, props.secondary && styles.secondaryText]}>
        {props.icon ? `${props.icon}  ` : ''}
        {props.label}
      </Text>
    </Pressable>
  );
}

/** A pictogram on a soft round tile. */
export function Tile({ emoji, size = 44 }: { emoji: string; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, borderRadius: size / 3 }]}
    >
      <Text style={{ fontSize: size * 0.52 }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexGrow: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.green,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  secondary: { backgroundColor: colors.pale },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  dimmed: { opacity: 0.5 },
  text: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: colors.forest },
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
});
