import { Pressable, StyleSheet, Text } from 'react-native';

export const colors = {
  ink: '#1b1b1b',
  muted: '#5c5c5c',
  green: '#1f6f43',
  pale: '#e8f2ec',
  line: '#dcdcdc',
  alert: '#a3261b',
};

export function Button(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [
        styles.button,
        props.secondary && styles.secondary,
        (pressed || props.disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.text, props.secondary && styles.secondaryText]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexGrow: 1,
    backgroundColor: colors.green,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondary: { backgroundColor: colors.pale },
  dimmed: { opacity: 0.6 },
  text: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondaryText: { color: colors.green },
});
