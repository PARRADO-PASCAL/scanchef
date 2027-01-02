# ScanChef

The app reads a photo of a till receipt, keeps only what can be cooked, then suggests recipes ranked by what was bought. Recipes can be saved as favourites. The receipt is read on the phone: recognition with ML Kit, corrections in a SQLite database. The interface is in French.

Recipes use everything available: the saved shopping lists added together (`src/stock.ts`). The recipes tab has two views, "Recherche" and "Mes favoris"; the search opens once a list is saved.

The "Placards" tab shows what is left: the saved lists, less what was cooked. There is one line per product (pesto rosso and pesto verde are two), and a recipe asking for the ingredient matches either. A quantity can be corrected or a product removed by hand; the correction is kept with the cooked recipes. Saved lists are not shown again: they only feed this tab. A copy of the content goes to the "placards" tab of the Google sheet.

"J'ai réalisé cette recette", on any recipe, asks how many times it was made, proposes what to take out of the stock and lets the user correct it (`src/consume.ts`). A quantity whose unit differs from the stock is left empty. The saved lists are not changed, and the last time can be undone.

A product the photo missed can be added by hand, or with the "Ajouter" button next to its line in "Voir ce qui est écarté". The app remembers the label and the name, and recognises the same label on later receipts (`src/learn.ts`).

When a weight is missing, it can be typed in or read from a photo of the package. A correction also applies to later receipts.

## Icon

The mark is a chef's hat whose base is a till receipt. The vector sources are in `assets/source/`; the PNGs in `assets/` are rendered from them at 1024 px (`logo.png` 256 px, `favicon.png` 48 px).

## Run on an Android phone

You need Node 22, Android Studio (SDK and JDK) and a phone connected over USB with debugging enabled.

    npm install
    npx expo run:android --device --variant release

The `release` variant then works without a computer. To develop with hot reloading, remove `--variant release`. Expo Go does not work, because ML Kit contains native code.

## Check the code

    npm run typecheck
    npm test

- `src/receiptRows.ts` puts each price back next to its product and corrects a tilted photo.
- `src/parseReceipt.ts` recognises products and leaves out VAT, totals and payment.
- `src/chains.test.ts` holds excerpts of real receipts, per store chain. For a new chain, add a case there.
- `src/ingredients.ts` lists the known ingredients. It is used to sort purchases and to compare them with recipes.
- `src/recipes.ts` ranks the recipes.

## Recipes

`data/recipes.json` is generated, do not edit it by hand. It combines:

- 30 simple recipes written for ScanChef, in `data/home-recipes.txt`;
- 369 recipes from METRO France (metro.fr), taken from the [dataset published on data.gouv.fr](https://www.data.gouv.fr/datasets/recettes-de-chefs-pour-professionnels), without the cocktails. The page states the CC BY 4.0 licence in its description and the Licence Ouverte 2.0 in its record. Both require the source to be credited, which the app does under each recipe.

To rebuild it after a change, download `metro-chef-recipes.json` from that page, then:

    node scripts/build-recipes.ts metro-chef-recipes.json

## Online search

`src/online.ts` searches the [Wikibooks cookbook](https://fr.wikibooks.org/wiki/Livre_de_cuisine) in French (CC BY-SA 4.0), when a list is saved, on "Voir les recettes" or when the user asks. The search field of the recipes tab also looks there by name. Only ingredient names and the words typed are sent. What a search finds stays on the phone for 7 days (200 recipes at most, not synced), so that the search field finds it again. The tests use a made-up page: the real format still has to be checked on a phone.

## Publish a version

Merging into `main` tags the commit `v…` and publishes a release with the APK, once the tests pass and the APK is built. The version is the one in `app.json` when it is higher than the latest tag, otherwise the latest tag with its patch number raised by one. For a new minor or major version, raise the version in `app.json` in the pull request.

A release can also be started by hand with "Release APK" in the Actions tab, or by pushing a tag such as `v1.6.0`.

Each pull request from a branch of the repository also produces a `pr-<number>` pre-release. Its APK installs next to the normal app, as "ScanChef PR <number>", with its own data. It is deleted when the pull request closes.

The APK is signed with the debug key of the React Native template, which is public and the same everywhere. That is fine for a prototype, not for the Play Store.
