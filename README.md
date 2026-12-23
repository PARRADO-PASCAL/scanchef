# ScanChef

L'appli lit un ticket de caisse en photo, n'en garde que les produits, puis affiche leur quantité et leur poids. Tout se passe sur le téléphone : la lecture avec ML Kit, et les corrections dans une base SQLite.

Quand un poids manque, on peut le saisir ou photographier l'emballage. Une correction vaut aussi pour les tickets suivants.

## Lancer sur un téléphone Android

Il faut Node 22, Android Studio (SDK et JDK) et un téléphone branché en USB avec le débogage activé.

    npm install
    npx expo run:android --device --variant release

La variante `release` fonctionne ensuite sans ordinateur. Pour développer avec rechargement à chaud, retire `--variant release`. Expo Go ne convient pas, car ML Kit contient du code natif.

## Vérifier le code

    npm run typecheck
    npm test

- `src/receiptRows.ts` remet chaque prix en face de son produit et corrige l'inclinaison de la photo.
- `src/parseReceipt.ts` reconnaît les produits et écarte TVA, totaux et paiement.
- `src/chains.test.ts` contient des extraits de vrais tickets, par enseigne. Pour une nouvelle enseigne, ajoute un cas ici.
