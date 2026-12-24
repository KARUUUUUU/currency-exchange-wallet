# Currency Exchange Wallet

A mobile currency exchange and demo wallet built with Expo and Supabase. The interface follows the [Wallet redesign Figma file](https://www.figma.com/design/uHlO3bBj2T2QgH3r8JcsJd/Untitled?node-id=2007-85). Users can hold demo balances in supported currencies, view published exchange rates, convert between currency wallets, transfer demo PHP balances to another confirmed app user, and inspect transaction receipts.

> **Portfolio demo:** No real money moves. Saved bank details are references only; there is no bank connection, card issuance, bill payment, or payment rail.

## Highlights

- Email and password authentication with a password protected app lock
- Currency wallets and worldwide rates from ExchangeRate-API's daily feed
- Server checked currency exchanges with atomic balance updates
- Demo deposits and transfers between confirmed app users
- Searchable activity, notifications, and receipts with transaction IDs
- Saved destinations, favorites, and recent methods
- Android APK preview and AAB production build profiles

## Tech stack

Expo, React Native, TypeScript, Expo Router, Supabase Auth, PostgreSQL with Row Level Security, Supabase Edge Functions, AsyncStorage, and EAS Build.

## Architecture

The application lives in [`mobile/`](mobile/). Expo Router screens are in `mobile/app/`, reusable UI is in `mobile/components/`, auth and wallet state are in `mobile/context/`, and the Supabase client and rate utilities are in `mobile/lib/`. Database scripts and the exchange Edge Function are in `mobile/supabase/`.

The earlier Create React App prototype is local only and is excluded from this repository. The Expo app is the portfolio project.

## Database and rates

For a new Supabase project, run the SQL scripts in this order in the Supabase SQL Editor:

1. [`wallet_backend.sql`](mobile/supabase/wallet_backend.sql)
2. [`global_exchange.sql`](mobile/supabase/global_exchange.sql)
3. [`destinations.sql`](mobile/supabase/destinations.sql)
4. [`transaction_receipts.sql`](mobile/supabase/transaction_receipts.sql)

The scripts use user scoped Row Level Security for wallet data. The exchange Edge Function validates the user and fetches the provider's rate before calling a server only database function. [ExchangeRate-API's open feed](https://www.exchangerate-api.com/docs/free) updates once per day, so the app displays its publication time and does not claim minute by minute quotes.

## Local setup

```powershell
cd mobile
npm ci
Copy-Item .env.example .env
```

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `mobile/.env` using your own Supabase project. Use only a publishable key in the app. Then run:

```powershell
npm run check
npx expo start
```

Deploy the Edge Function after linking the Supabase project:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy global-exchange
```

## Android builds

Configure the same public Supabase environment variables in EAS, then build from `mobile/`:

```powershell
eas build --platform android --profile preview
eas build --platform android --profile production
```

The preview profile produces an APK and the production profile produces an AAB. See the [mobile README](mobile/README.md) for more setup and feature details.

## Portfolio demo

- Demo video: add link
- APK download: add EAS artifact link
- Screenshots: add link
- Source code: https://github.com/KARUUUUUU/currency-exchange-wallet
