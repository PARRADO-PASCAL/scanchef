import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { isConfigured, isSignedIn, signIn, signOut } from './googleAuth';
import { onSyncState, SHEET_NAME, syncNow, syncState, type SyncState } from './sync';
import { Button, card, colors } from './ui';

/** Connects the app to the user's Google account, where the tickets and recipes are mirrored. */
export function SyncPanel() {
  const [state, setState] = useState<SyncState>(syncState());
  const [signedIn, setSignedIn] = useState(isSignedIn());
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => onSyncState(setState), []);

  if (!isConfigured()) return null;

  async function connect() {
    setProblem(null);
    try {
      if (await signIn()) {
        setSignedIn(true);
        await syncNow();
      }
    } catch (error) {
      setProblem(`Connexion impossible : ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function disconnect() {
    await signOut();
    setSignedIn(false);
    await syncNow();
  }

  const last = state.at ? new Date(state.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Sauvegarde Google Sheets</Text>
      {signedIn ? (
        <>
          <Text style={styles.detail}>
            {state.status === 'syncing' && 'Synchronisation…'}
            {state.status === 'idle' && `Synchronisé avec « ${SHEET_NAME} »${last ? ` à ${last}` : ''}.`}
            {state.status === 'error' && `Échec : ${state.error}`}
            {state.status === 'off' && 'Connecté.'}
          </Text>
          <Button secondary label="Synchroniser maintenant" onPress={() => void syncNow()} disabled={state.status === 'syncing'} />
          <Button secondary label="Se déconnecter" onPress={() => void disconnect()} />
        </>
      ) : (
        <>
          <Text style={styles.detail}>
            Tes tickets et tes recettes sont copiés dans un classeur « {SHEET_NAME} » de ton compte Google. ScanChef ne voit
            aucun autre fichier.
          </Text>
          <Button label="Se connecter avec Google" onPress={() => void connect()} />
        </>
      )}
      {problem && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { ...card, gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  detail: { fontSize: 13, color: colors.muted },
  problem: { fontSize: 13, color: colors.alert },
});
