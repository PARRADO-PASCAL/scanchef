# ScanChef : étape 1, lecture de tickets

L'appli photographie un ticket (ou ouvre une photo existante) et affiche le texte reconnu, ligne par ligne. La reconnaissance se fait sur le téléphone avec ML Kit.

## Lancer sur un téléphone Android

Il faut Node 22, Android Studio (SDK et JDK) et un téléphone branché en USB avec le débogage activé.

    npm install
    npx expo run:android --device --variant release

La variante `release` fonctionne ensuite sans ordinateur. Pour développer avec rechargement à chaud, retire `--variant release`. Expo Go ne convient pas, car ML Kit contient du code natif.

## Vérifier le code

    npm run typecheck
    npm test

`src/receiptRows.ts` remet chaque prix en face de son produit et corrige l'inclinaison de la photo.
