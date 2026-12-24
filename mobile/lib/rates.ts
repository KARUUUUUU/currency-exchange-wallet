import AsyncStorage from '@react-native-async-storage/async-storage';

export type RateFeed = { rates: Record<string, number>; updatedAt: number; nextUpdateAt: number };
const cacheKey = 'wallet-rate-feed-v1';

function valid(value: unknown): value is RateFeed {
  if (!value || typeof value !== 'object') return false;
  const feed = value as RateFeed;
  return Number.isFinite(feed.updatedAt) && Date.now() - feed.updatedAt < 48 * 3600 * 1000 && typeof feed.rates === 'object' && feed.rates.USD === 1;
}

export async function loadRates(force = false): Promise<RateFeed> {
  let cached: RateFeed | null = null;
  try { const raw = await AsyncStorage.getItem(cacheKey); if (raw) { const parsed = JSON.parse(raw); if (valid(parsed)) cached = parsed; } } catch { /* cache is optional */ }
  if (!force && cached && Date.now() < cached.nextUpdateAt) return cached;
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!response.ok) throw new Error('Live rates are unavailable');
    const data = await response.json();
    if (data.result !== 'success' || data.base_code !== 'USD' || !data.rates || data.rates.USD !== 1) throw new Error('Invalid rate response');
    const rates = Object.fromEntries(Object.entries(data.rates).filter(([code, rate]) => /^[A-Z]{3}$/.test(code) && typeof rate === 'number' && Number.isFinite(rate) && rate > 0));
    const feed = { rates, updatedAt: data.time_last_update_unix * 1000, nextUpdateAt: data.time_next_update_unix * 1000 };
    if (!valid(feed)) throw new Error('Rates are out of date');
    await AsyncStorage.setItem(cacheKey, JSON.stringify(feed));
    return feed;
  } catch (error) {
    if (cached && !force) return cached;
    throw error;
  }
}

export function pairRate(feed: RateFeed | null, from: string, to: string) {
  if (!feed || !feed.rates[from] || !feed.rates[to]) return 0;
  return feed.rates[to] / feed.rates[from];
}

export function formatMoney(amount: number, code: string) {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' ' + code;
}

export function currencyName(code: string) {
  try { const DisplayNames = (Intl as unknown as { DisplayNames?: new (locales: string[], options: { type: string }) => { of: (value: string) => string } }).DisplayNames; return DisplayNames ? new DisplayNames(['en'], { type: 'currency' }).of(code) : code; } catch { return code; }
}
