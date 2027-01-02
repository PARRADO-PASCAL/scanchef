# Google sync setup

ScanChef copies the saved receipts and recipes into a Google Sheets workbook called
"ScanChef" in the user's own Google account. The app only gets the `drive.file` scope:
it sees the files it created, nothing else in the Drive.

A pull request build uses a separate workbook, "ScanChef-PR" (`EXPO_PUBLIC_SHEET_TITLE`, set by the
release workflow), so trying it never changes the main one.

Client IDs are public identifiers, not secrets. Never commit a client secret: none is needed.

## Why two clients

A Google Android client is tied to one package name and one signing certificate.
The release workflow builds two kinds of APK:

| Build | Package | Client ID variable |
|---|---|---|
| `main` / release | `com.parrado.scanchef` | `SCANCHEF_CLIENT_ID` |
| pull request | `com.parrado.scanchef.pr` | `SCANCHEF_CLIENT_ID_PR` |

All pull requests share the one `.pr` client, since they share the package name.
Both APKs are signed with the debug keystore that `expo prebuild` generates, whose SHA-1 is
`5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. If the workflow ever signs with
another key, use the SHA-1 of that key instead (`keytool -list -v -keystore <file>`).

## One-time setup in Google Cloud Console

1. Create a project (console.cloud.google.com).
2. **APIs & Services → Library**: enable **Google Sheets API** and **Google Drive API**.
3. **Google Auth Platform → Branding / Audience**: choose *External*. While the app is in
   *Testing*, add your Gmail address under **Test users** (only listed users can sign in).
4. **Data Access**: add the scope `https://www.googleapis.com/auth/drive.file` (non-sensitive).
5. **Clients → Create client → Android**, twice:
   - `ScanChef main`: package `com.parrado.scanchef`, SHA-1 above.
   - `ScanChef PR`: package `com.parrado.scanchef.pr`, same SHA-1.
   For each, open **Advanced settings** and tick **Enable custom URI scheme**: the app returns
   from Google through `<package name>:/oauth2redirect`.
6. Copy each **Client ID** (`123-abc.apps.googleusercontent.com`).

## GitHub

Repository → Settings → Secrets and variables → Actions → **Variables** (not secrets):

- `SCANCHEF_CLIENT_ID` = the main client ID
- `SCANCHEF_CLIENT_ID_PR` = the PR client ID

If a variable is empty the build still works; the "Compte" tab only says that Google sign-in is not available.

## Local development

```
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<client id> npx expo run:android
```

A development build installs as `com.parrado.scanchef`, so use the main client.
Expo Go cannot be used: the redirect scheme is the app's own package name.

## iOS

Create an iOS client with bundle ID `com.parrado.scanchef`, then set
`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. The redirect is the client ID reversed
(`com.googleusercontent.apps.<id>:/oauth2redirect`) and the app's `scheme` must be added to
`app.json` accordingly. The workflow only builds Android today.

## How the sync behaves

- Each save of receipts, favourites, online recipes, cooked meals or "at home" ingredients
  schedules a sync 1.5 s later; the app also syncs when it opens.
- One tab per dataset (`tickets`, `favoris`, `recettes_web`, `cuisine`, `a_la_maison`) and a
  `meta` tab with each dataset's last change date. Edit the sheet by hand if you like: keep the
  `json` column valid, it is what the app reads back.
- For each dataset the most recent side wins (phone or sheet), so two phones editing the same
  dataset offline will keep only the latest one. Deletions sync.
- Signing out revokes the token; the data stays on the phone and in the sheet.
