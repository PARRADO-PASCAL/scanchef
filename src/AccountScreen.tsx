import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { currentAccount, isConfigured, isSignedIn, signIn, signOut, type Account } from './googleAuth';
import { onSyncState, SHEET_NAME, syncNow, syncState, type SyncState } from './sync';
import { Button, card, colors } from './ui';

/** The Google account the tickets and recipes are mirrored to, and the way to connect it. */
export function AccountScreen() {
  const [state, setState] = useState<SyncState>(syncState());
  const [signedIn, setSignedIn] = useState(isSignedIn());
  const [problem, setProblem] = useState<string | null>(null);

  const [account, setAccount] = useState<Account | null>(null);
  const [unknown, setUnknown] = useState(false);

  useEffect(() => onSyncState(setState), []);

  // Asked again after each sync: it may have failed without network, or found access removed.
  useEffect(() => {
    if (!isConfigured() || state.status === 'syncing') return;
    if (!isSignedIn()) {
      setSignedIn(false);
      setAccount(null);
      return;
    }
    let current = true;
    setSignedIn(true);
    currentAccount().then(
      (found) => {
        if (!current) return;
        setAccount(found);
        setUnknown(false);
      },
      () => {
        if (!current) return;
        setUnknown(true);
        setSignedIn(isSignedIn());
      }
    );
    return () => {
      current = false;
    };
  }, [signedIn, state]);

  if (!isConfigured()) {
    return <Text style={styles.detail}>La connexion Google n'est pas disponible dans cette version de l'app.</Text>;
  }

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
    setAccount(null);
    setUnknown(false);
    await syncNow();
  }

  const last = state.at ? new Date(state.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <View style={styles.stack}>
      <View style={[styles.box, styles.identity]}>
        <View style={styles.avatar}>
          <Text style={styles.initial}>{account ? (account.name || account.email).charAt(0).toUpperCase() : '👤'}</Text>
        </View>
        <View style={styles.who}>
          {!signedIn ? (
            <Text style={styles.title}>Aucun compte connecté</Text>
          ) : account ? (
            <>
              {account.name !== '' && <Text style={styles.title}>{account.name}</Text>}
              <Text style={styles.detail}>{account.email}</Text>
            </>
          ) : (
            <>
              <Text style={styles.title}>Compte Google connecté</Text>
              <Text style={styles.detail}>{unknown ? 'Adresse indisponible pour le moment.' : 'Lecture de l\'adresse…'}</Text>
            </>
          )}
        </View>
      </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  box: { ...card, gap: 8 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 22, fontWeight: '700', color: colors.ink },
  who: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  detail: { fontSize: 13, color: colors.muted },
  problem: { fontSize: 13, color: colors.alert },
});
