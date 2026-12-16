# Play Together App

Expo / React Native client for the **Play Together** platform, talking to the NestJS API v2.

It covers the player-facing surface: OTP registration and password reset, hobby onboarding,
search and filtering, player profiles with weekly availability, the hire → accept → session →
review flow, wallet (deposits, withdrawals, pending credits), charity donations, ratings, reports,
feedback, chat, notifications, search history and recommendations.

## Stack

Expo SDK 58 · React Native 0.88 · React 19 · Expo Router · TanStack Query 5 · Zustand 5 · axios

## Getting started

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL, defaults to http://localhost:3000/api/v2
npm start              # Expo dev server; press w for web, or scan the QR in Expo Go
```

The API must be running (see `play-together-be`). Seeded accounts:

| Role | Email | Password |
| --- | --- | --- |
| Player | `demo.player1..6@playtogether.local` | `Demo@12345` |
| Hirer | `demo.hirer1..2@playtogether.local` | `Demo@12345` |
| Charity | `charity@playtogether.local` | `Charity@12345` |

Every module the screens import today is bundled in **Expo Go**, so the demo needs no development
build — the one exception is Google sign-in on a phone or tablet, which Expo Go cannot complete at
all (see `docs/google-signin.md`, and the note under Configuration below). For that one flow, build
an installable APK with `eas build --profile preview --platform android`. `eas.json` also carries
`development` and `development-device`, but those set `developmentClient: true` and therefore need
`expo-dev-client`, which is deliberately not installed — installing it would make `npx expo start`
target a dev build instead of Expo Go for every other screen.

Web works too: `npm run web` serves the app on port 8081 with `localStorage` standing in for
SecureStore.

## Scripts

```bash
npm start             # Expo dev server (Metro)
npm run android       # dev server + Android client
npm run ios           # dev server + iOS simulator
npm run web           # dev server + browser on port 8081
npm run typecheck     # tsc --noEmit
npm run lint          # expo lint
npm test              # jest (jest-expo preset); CI runs it
npm run test:watch    # jest --watch
npm run api:generate  # regenerate src/api/generated from the API OpenAPI document
```

## Tests

Nine suites over the pure layers only: the responsive grid arithmetic, the VND and number/date
conversions, the wire-to-legacy mappers for order, account and balance, the validators, the discovery
`?source=` table, the trend chart's bar math, the Google OAuth failure messages, the installed-app
redirect/scheme derivation (which is what keeps `app.config.ts` and `src/` agreeing on one string), and
the native-intent rule that keeps expo-router from rendering the OAuth callback as a route. They run
on Node, so no screen import happens — that is deliberate, not an oversight: jest cannot import
any component of this app today because `expo-asset` resolves only under `node_modules/expo`,
which Metro understands and Node's standard resolver does not. Anything device-only (keyboard
behaviour, safe areas, native Google sign-in) still needs a real phone.

## Configuration

`src/api/endpoints.ts` reads `EXPO_PUBLIC_API_URL` and falls back to
`http://localhost:3000/api/v2`. Expo inlines `EXPO_PUBLIC_*` variables at bundle time, so restart
Metro (`npx expo start -c`) after changing `.env`. The file is git-ignored; `.env.example` is the
tracked template.

On a physical device `localhost` points at the phone, not your machine — use your machine's LAN IP
(`EXPO_PUBLIC_API_URL=http://192.168.x.x:3000/api/v2`) and make sure the API is listening on it.

A standalone Android build then needs one more thing that Expo Go gives you for free: Android 9+ refuses
plain HTTP unless the app opts in, and SDK 58 has no `app.json` key for it, so
`plugins/withAndroidCleartext.js` writes `android:usesCleartextTraffic="true"` into the generated
manifest. Without that opt-in every API call fails before the network is touched, on a build that
otherwise signs in fine. Delete the plugin once the API is served over HTTPS.

Google sign-in is optional and configured per platform. In the browser: `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
plus the same value as `GOOGLE_CLIENT_ID` on the API. On a phone or tablet build: also an OAuth client
of type Android (`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, package `com.playtogether.app` + the build's
SHA-1) and the matching `GOOGLE_ANDROID_CLIENT_ID` on the API — the same hook then runs the
authorization-code flow with PKCE, which is what an installed-app client can finish and a Web client
cannot. Setting it changes the native project too, because `app.config.ts` registers the
`com.googleusercontent.apps.<id>` return scheme Google redirects to, so a build made without the
variable cannot come back. Expo Go never completes sign-in (its own package and `exp://` scheme are
what Google sees), and the button says so there instead of opening a flow that cannot return. Full
walkthrough: `docs/google-signin.md` in the project root. When Google reports a failure back to the
app, the toast names the reason (wrong client type, expired grant, cancelled consent) instead of a
bare "đăng nhập thất bại" — errors Google keeps inside its own popup page still look like nothing
happened.

The Android client already exists in the Google project: client ID
`606945851708-cj8l2b67qie9ougprndr7vn1k9uof7k1.apps.googleusercontent.com`, SHA-1
`4D:86:07:82:4F:65:21:E3:CF:E7:13:51:D4:55:02:E9:49:DF:9C:10` (the project's default EAS keystore —
`eas build` reports `Using Keystore from configuration: Build Credentials A6ccPXjA8H (default)`, so
profiles do not rotate it). Neither value is a secret — an installed-app client
has no secret — but note that `.env` is gitignored and therefore **not uploaded to the EAS builder**,
so a cloud build reads these from EAS Variables instead: `eas env:set --name … --environment preview`,
with `"environment": "preview"` on the profile in `eas.json`. The Android ID is deliberately *not* in
the local `.env` (Expo Go cannot finish the flow anyway), which has one consequence worth remembering:
`app.config.ts` only registers the `com.googleusercontent.apps.<id>` return scheme when that variable
is set, so a local `expo prebuild` without it generates a native project that Google cannot return to.

## API layer

The app was written against the original v1 API, so `src/api` is an anti-corruption layer that
keeps the legacy view models while every request goes to v2:

| Path | Role |
| --- | --- |
| `src/api/client.ts` | axios instance, bearer token, `problem+json` → `ApiError`, single-flight refresh on `401` with one retry |
| `src/api/endpoints.ts` | `API_ROOT` plus the feature URL prefixes |
| `src/api/v2/types.ts` | Wire types for the v2 responses |
| `src/api/v2/mappers.ts` | `toLegacy*` mappers from v2 wire types to the app's existing models |
| `src/api/services/` | `auth`, `users`, `catalog`, `orders`, `content` — screens call these, never axios directly |
| `src/api/services/uploads.ts` | `POST /uploads` multipart helper (native part on device, blob read on web) |
| `src/lib/assets.ts` | `resolveAssetUrl()` — joins a stored `/uploads/...` path onto the API origin |
| `src/api/generated/` | Orval output (`npm run api:generate`), kept for the next migration step; no screen imports it yet |

Auth state lives in `src/store/auth.ts` (Zustand). Tokens are persisted through
`src/lib/storage.ts` — `expo-secure-store` on device, `localStorage` on web — and the store is
bootstrapped once from `src/app/_layout.tsx`, which also redirects signed-out users to
`/(auth)/login`.

## Routes

Every file under `src/app/` is a screen (Expo Router); `_layout.tsx` files define the navigators.

```text
src/app/
  _layout.tsx                  Fonts, splash, auth bootstrap, signed-out redirect
  index.tsx                    Entry redirect
  (auth)/                      login, register, complete-register, forgot-password, change-password
  (tabs)/                      home, charity, history, notifications, personal
  onboarding/take-categories   Hobby selection after first sign-in
  player/[id]                  Public profile + availability
  player-list?source=new-accounts|same-hobbies|top-rating|recent-orders|recommend
  filter, search
  send-hiring-request, hiring-negotiating/[orderId], hiring-stage/[orderId], receive-request/[orderId]
  end-order/[orderId] (the rating form is a sheet over it), end-order-early/[orderId],
  report/[target]?kind=order|rating
  chat/[orderId], history/[orderId]
  charity/[charityId], charity-donate/[charityId]
  deposit, withdraw, transactions, unactive-balance
  update-skills, hour-form, update-hours, update-hobbies, manage-hiring
  favorite-games, ratings/[userId], feedback, feedback-create
  statistics, policies, user-profile, personal-change-password
  behavior-history, blocked-users
```

## Notes

- Giao diện tuân theo brand contract ở [`DESIGN.md`](../DESIGN.md) gốc repo: màu, thang chữ, khoảng
  cách, bo góc, độ nổi và chuyển động đều lấy từ `src/theme`; màn hình không viết `fontSize` số trần.

- Picking a picture in "Thông tin tài khoản" (avatar) or "Thêm ảnh" (gallery) uploads the real file
  with `POST /uploads` and stores the returned root-relative path; the base64/blob URI is only ever
  used for the on-screen preview, never sent to the API. Rendering goes through `resolveAssetUrl()`,
  because the path is relative to the API host, not to the app host. When the backend swaps its
  storage driver for a third-party provider, only that helper and `uploads.ts` need to change here.
- Lists never load a full-size picture: `gridAvatarUrl(thumb, full)` (`src/lib/assets.ts`) prefers the
  320px copy the API stores beside anything it hosts and falls back to the original when there is none,
  so a Google photo and a picture that never needed a copy still render. The mappers apply it to every
  `avatar` field, and a gallery tile uses `thumbLink` while the lightbox keeps `imageLink` — the tap-in
  view is the one place the real file earns its bytes. A stored URL is not a trusted value, so this
  never changes what the app asks the server for beyond the path the server itself issued.
- Every list on a screen has to answer three states — loading, nothing to show, request failed — and
  `src/lib/__tests__/renderStates.spec.ts` holds that line by reading the sources; the repo has no
  component-test runner, so the branches are guarded by contract instead of by render. It exists because
  a section that unmounts itself at zero rows is indistinguishable from a failed request. The shared
  `SelectField` sheet carries the same rule for its option list (`emptyText`), so a picker fed by a catalog
  that came back empty says so instead of opening a blank panel.
- Pages still consume the legacy models re-exported by `src/api/types.ts`; the v2 shapes appear only
  in `src/api/v2` and the services. New screens can use the generated Orval client directly.
- `ios/` and `android/` are produced by Expo CNG and are git-ignored — configure native behaviour in
  `app.json` (static) or `app.config.ts` (anything that depends on an environment variable, today the
  Google sign-in return scheme) and config plugins instead of editing them.
- The recommendation rail on Home uses the v2 `score` as a shared-game count, so it filters on
  `score > 0` and hides when no suggestion matches the hirer's hobbies and searches.

## License

MIT — see `LICENSE`. Student capstone project; verify third-party assets before commercial use.
