# Table Secret — staff app (Android and iPhone)

By AS 426 Studios. A native React Native (Expo) app for **restaurant managers** and **waiters**.
It talks to the same server and database as the Table Secret website, so nothing is duplicated.

## What is in the app

**Waiter**
- Live orders (refreshes every 8 seconds), with Accept, Start preparing, Confirm delivered and Cancel (reason required).
- Today, earlier unfinished orders, order history by date, search, table and status filters.
- Table requests: when a customer taps "Call waiter" or "Ask for the bill" on the menu, it appears here.
- Push notifications for new orders and table requests, even when the app is closed.
- First-login password change, change password, sign out.

**Manager** (everything a waiter has, plus)
- Menu manager: add, edit, remove dishes, sold-out switch, photos, secret dishes, save to publish.
- Manage waiters: create, suspend or activate, reset password, remove.
- Monthly sales, customer reviews, dish performance, daily dish insights.
- Restaurant details (name, tagline, note, customer ordering on or off).
- QR code and customer link with copy and share.

**Super Admin** keeps using the website. In the website's new **Mobile app** page the Super Admin can:
- switch the app on or off for a restaurant,
- turn individual features on or off for managers and waiters,
- turn push notifications on or off per restaurant,
- put the whole app into maintenance mode, require a minimum app version,
- show an announcement popup to every staff phone,
- send a push notification to one restaurant or everyone.

## Run it

```bash
npm install
npx expo start
```

Open it in **Expo Go**, or build a development build (push notifications need a development build or a store build; Expo Go does not support them on Android).

The server address is set in `app.json` (`extra.apiUrl`). To point at another server while testing:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 npx expo start
```

## Build installable apps

You need an Expo account (free). Never share your Expo or Apple passwords in chat; sign in through the tools.

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # creates the project id used for push notifications
npx eas-cli@latest build --platform android --profile preview   # installable APK
npx eas-cli@latest build --platform ios --profile preview       # needs an Apple Developer account
```

After `eas init`, add the printed project id to `app.json` under `expo.extra.eas.projectId`.

Android and iPhone use the same code. Android publishing costs a one-time $25. Apple needs a $99 per year developer account.

## How sign-in works

The app signs in with `POST /api/auth/login` and sends the header `x-client: mobile`, so the server returns a session token in the response. The token is kept in the phone's secure storage and sent as `Authorization: Bearer …`. Roles and restaurant isolation are enforced by the server, exactly as on the website.

## Project layout

```
src/app/            screens (expo-router)
  login.tsx, change-password.tsx
  (waiter)/         waiter orders and account
  (manager)/        manager tabs: orders, menu, waiters, more; plus sales, reviews, performance, insights, settings, qr
src/components/     shared UI, orders list, dish editor, animations
src/lib/            api client, auth, app controls, push, theme
```

Super Admin accounts are not supported in the app and are sent to the website.
