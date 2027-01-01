import { Pressable, StyleSheet, Text, View } from 'react-native';

import { card, colors } from './ui';

/** Where a receipt comes in: by taking its photo, or by choosing one in the gallery. */
export function PhotoCard(props: {
  /** A list is already open: further photos are added to it. */
  adding: boolean;
  disabled: boolean;
  onPick: (source: 'camera' | 'library') => void;
}) {
  const { adding, disabled, onPick } = props;
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.title}>{adding ? 'Ajouter une autre photo' : 'Ajoute ton ticket de caisse'}</Text>
        <Text style={styles.subtitle}>
          {adding
            ? "Ticket long ? Les lignes communes ne comptent qu'une fois."
            : "Prends-le en photo ou choisis une image dans ta galerie : l'appli lit les produits pour toi."}
        </Text>
      </View>
      <View style={styles.choices}>
        <Choice
          emoji="📷"
          label="Prendre en photo"
          compact={adding}
          disabled={disabled}
          onPress={() => onPick('camera')}
        />
        <Choice
          secondary
          emoji="🖼️"
          label="Depuis la galerie"
          compact={adding}
          disabled={disabled}
          onPress={() => onPick('library')}
        />
      </View>
    </View>
  );
}

function Choice(props: {
  emoji: string;
  label: string;
  secondary?: boolean;
  compact: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.choice,
        props.compact && styles.compact,
        props.secondary && styles.secondary,
        pressed && styles.pressed,
        props.disabled && styles.dimmed,
      ]}
    >
      <Text style={props.compact ? styles.smallEmoji : styles.emoji}>{props.emoji}</Text>
      <Text style={[styles.label, props.secondary && styles.secondaryLabel]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { ...card, padding: 16, gap: 14 },
  heading: { gap: 4 },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 21, color: colors.muted },
  choices: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.green,
    backgroundColor: colors.green,
  },
  compact: { minHeight: 76, gap: 4, padding: 8 },
  secondary: { borderStyle: 'dashed', backgroundColor: colors.pale },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  dimmed: { opacity: 0.5 },
  emoji: { fontSize: 38 },
  smallEmoji: { fontSize: 24 },
  label: { fontSize: 15, fontWeight: '700', color: '#fff', textAlign: 'center' },
  secondaryLabel: { color: colors.forest },
});
