import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Sign in required' }, 401);
    const url = Deno.env.get('SUPABASE_URL');
    const publicKey = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
    const secretKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    if (!url || !publicKey || !secretKey) return json({ error: 'Function keys are unavailable' }, 500);
    const authClient = createClient(url, publicKey, { auth: { persistSession: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: 'Sign in required' }, 401);
    const body = await request.json();
    const from = String(body.from || '').toUpperCase();
    const to = String(body.to || '').toUpperCase();
    const amount = Number(body.amount);
    const expectedRate = Number(body.expectedRate);
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || from === to || !Number.isFinite(amount) || amount <= 0 || amount > 100000 || Math.round(amount * 10000) !== amount * 10000) return json({ error: 'Invalid exchange details' }, 400);
    const feedResponse = await fetch('https://open.er-api.com/v6/latest/USD', { headers: { Accept: 'application/json' } });
    if (!feedResponse.ok) return json({ error: 'Live rates are unavailable. Try again later.' }, 503);
    const feed = await feedResponse.json();
    if (feed.result !== 'success' || feed.base_code !== 'USD' || !feed.rates || !feed.rates[from] || !feed.rates[to]) return json({ error: 'Currency is not supported by the rate provider' }, 400);
    if (!Number.isFinite(feed.time_last_update_unix) || Date.now() / 1000 - feed.time_last_update_unix > 48 * 3600) return json({ error: 'Rate is too old. Try again later.' }, 503);
    const rate = feed.rates[to] / feed.rates[from];
    if (!Number.isFinite(expectedRate) || Math.abs(expectedRate / rate - 1) > 0.000001) return json({ error: 'The rate changed. Review your exchange again.' }, 409);
    const admin = createClient(url, secretKey, { auth: { persistSession: false } });
    const { data, error } = await admin.rpc('exchange_money_global', { p_user_id: authData.user.id, p_from: from, p_to: to, p_amount: amount, p_rate: rate, p_rate_updated_at: new Date(feed.time_last_update_unix * 1000).toISOString() });
    if (error) return json({ error: error.message }, 400);
    return json(data);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Exchange failed' }, 500);
  }
});
