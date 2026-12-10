# exp-tracker

A Splitwise-style expense sharing app for iOS, Android and web, built with Expo (Expo Router) and a Node.js + Express + MongoDB API. Amounts are in INR.

## Structure

- `src/` – the Expo app (routes in `src/app/`)
- `server/` – the Express API (TypeScript, Mongoose, JWT auth)

## Run it

1. API – copy `server/.env.example` to `server/.env`, fill in the values, then:

   ```bash
   cd server
   npm install
   npm run dev
   ```

2. App (from the repo root):

   ```bash
   npm install
   npx expo start
   ```

   Set `EXPO_PUBLIC_API_URL` to point the app at a deployed API. In development it finds the API on your machine automatically.

## Checks

```bash
npx tsc --noEmit        # app typecheck
npx expo lint           # app lint
cd server && npm run typecheck
```
