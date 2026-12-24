# Currency Exchange Mobile

Expo and Supabase portfolio wallet based on the Figma **Wallet redesign** page. Balances, transactions, notifications, and app-lock preference load from PostgreSQL. Exchange quotes load from the ExchangeRate-API open feed and are checked server-side before a demo exchange. When app lock is enabled, a restored session or return from the background requires the account password. Top ups and transfers move only **demo balances** inside this app; no bank or payment rail is connected.

## Tech stack

- Expo SDK 58, React Native, TypeScript, Expo Router, StyleSheet
- Supabase Auth and PostgreSQL with Row Level Security
- AsyncStorage for persisted Auth sessions
- EAS Build: Android APK preview and AAB production profiles

## Architecture

```text
app/(auth)/         Sign in and sign up
app/(tabs)/         Home, Exchange, Activity, Account
app/flow/[screen]   Review, complete, and account detail states
components/         Wallet UI and flow screens
context/            Auth and Supabase wallet data
lib/                Supabase client
types/              Wallet and database types
supabase/           SQL schema and RLS
```

The app has four top-level tabs and the mapped states from the Figma page:

1. Wallet home and updated balances across acquired currencies after exchange, top up, and send.
2. Searchable global currency picker, daily live quotes, exchange review, and completion.
3. Activity, Exchanges, Money in, Money out, search, and receipts with transaction IDs.
4. Add money, review top up, and completion.
5. Send money, review transfer, and completion.
6. Account, personal details, notifications and read state, currencies, help, and app lock on/off.

## Database schema

Run [wallet_backend.sql](supabase/wallet_backend.sql) in the **Supabase SQL Editor**. It creates per-user accounts, transactions, notifications, settings, an exchange-rate table, RLS, and database functions for initializing wallets, demo PHP or USD top up, exchange, and sending money to another confirmed user. Then run [global_exchange.sql](supabase/global_exchange.sql), [destinations.sql](supabase/destinations.sql), and [transaction_receipts.sql](supabase/transaction_receipts.sql) in that order.

Balances start at zero. Run [global_exchange.sql](supabase/global_exchange.sql) in the Supabase SQL Editor after the main script to support wallets and exchanges in provider-supported currencies. The **Add money** screen creates a PHP or USD demo top up. Exchange and send operations check the source balance and execute atomically in PostgreSQL. The database denies direct client writes to balances and transactions. The earlier [schema.sql](supabase/schema.sql) is a legacy records scaffold and is not used by this wallet UI.

## Global rates and exchange deployment

The open [ExchangeRate-API feed](https://www.exchangerate-api.com/docs/free) supplies its supported ISO currency codes and rates. It updates once per day, requires attribution, and may be rate limited. The picker lists the codes the feed actually returns; it does not claim unsupported currencies are available. Rates are cached until the feed's next update. The rate date is visible in the app.

After running `supabase/global_exchange.sql` in the Supabase SQL Editor, deploy the server-side validator from this project:

```powershell
cd mobile
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy global-exchange --no-verify-jwt
```

The Edge Function verifies the user's JWT, fetches the provider's current rate, rejects a changed quote, and calls a service-role-only database function. Supabase supplies its publishable and secret keys to hosted Edge Functions. Do not put a secret key in Expo environment variables. Exchanges remain demo balance transfers with zero fees and no real funds or bank connection.

## Local setup

To initialize a new Expo TypeScript project and install the core dependencies:

```powershell
npx create-expo-app@latest mobile --template tabs --yes
cd mobile
npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill @expo/vector-icons react-native-web
```

This repository already contains the project. For this checkout:

```powershell
cd mobile
npm ci
Copy-Item .env.example .env
# Edit .env with your Supabase project URL and publishable key.
npm run check
npx expo start --clear
```

The `.env` file is ignored by Git. Never put a secret or service role key in an `EXPO_PUBLIC_*` variable. Supabase may require email confirmation before a new account can sign in.

## Android builds

Install and log in to EAS CLI, link the Expo project, and configure the same two public environment variables in the EAS preview and production environments:

```powershell
npm install --global eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
eas build --platform android --profile production
```

The preview profile outputs an installable `.apk`; production outputs a Google Play `.aab`. Review the Android package name in [app.json](app.json) before publishing.

## Portfolio demo and downloads

- Demo video: **Add URL**
- Preview APK: **Add EAS artifact URL**
- Play Store listing: **Add URL when published**
- Source repository: https://github.com/KARUUUUUU/currency-exchange-wallet

## Cash in, transfers, and saved banks

The Cash in / Deposit and Transfer screens list planned rails and keep separate recent and favorite methods in `wallet_destinations` with user-scoped RLS. Run `supabase/destinations.sql` for a new project. Bank entries store only a bank name, nickname, and final four account digits. They are saved references, not authenticated bank connections. Demo deposit and transfers between confirmed app users are the only executable money movements. Other bank, e-wallet, counter, mobile load, bill payment, and international transfer options do not initiate payments until a licensed provider integration is added. The app does not issue cards.
