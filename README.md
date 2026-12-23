# ScanChef

L'appli lit un ticket de caisse en photo, n'en garde que ce qui sert à cuisiner, puis propose des recettes classées selon ces achats. Les recettes peuvent être gardées en favoris. La lecture du ticket se fait sur le téléphone : la lecture avec ML Kit, et les corrections dans une base SQLite.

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
- `src/ingredients.ts` liste les ingrédients connus. Il sert à trier les achats et à les comparer aux recettes.
- `src/recipes.ts` classe les recettes.

## Recettes

`data/recipes.json` est généré, ne le modifie pas à la main. Il réunit :

- 30 recettes simples écrites pour ScanChef, dans `data/recettes-maison.txt` ;
- 369 recettes de METRO France (metro.fr), issues du [jeu de données publié sur data.gouv.fr](https://www.data.gouv.fr/datasets/recettes-de-chefs-pour-professionnels), sans les cocktails. La page indique la licence CC BY 4.0 dans sa description et la Licence Ouverte 2.0 dans sa fiche. Les deux demandent de citer la source, ce que fait l'appli sous chaque recette.

Pour le régénérer après une modification, télécharge `metro-chef-recipes.json` depuis cette page, puis :

    node scripts/build-recipes.ts metro-chef-recipes.json

## Recherche en ligne

`src/online.ts` cherche dans le [livre de cuisine de Wikibooks](https://fr.wikibooks.org/wiki/Livre_de_cuisine) (CC BY-SA 4.0), à la demande de l'utilisateur. Seuls des noms d'ingrédients sont envoyés. Les tests utilisent une page inventée : le format réel reste à vérifier sur téléphone.

## Publier une version

Dans l'onglet Actions de GitHub, lance « Release APK » et indique un numéro de version. Le workflow teste le code, compile l'APK, crée le tag `v…` et la release qui contient l'APK. Pousser un tag `v1.5.0` a le même effet.

Chaque pull request du dépôt produit aussi une pré-release `pr-<numéro>`. Son APK s'installe à côté de l'appli normale, sous le nom « ScanChef PR <numéro> », avec ses propres données. Elle est supprimée à la fermeture de la pull request.

L'APK est signé avec la clé de débogage du modèle React Native, publique et identique partout. Cela convient à un prototype, pas à une publication sur le Play Store.

