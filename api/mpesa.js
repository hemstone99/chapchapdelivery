import supabase from './db-client.js';
import { notify, audit } from './_auth.js';

const SANDBOX_SHORTCODE = '174379';
const SANDBOX_PASSKEY = 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';

let settingsCache = { at: 0, map: {} };

async function loadSettings() {
  if (Date.now() - settingsCache.at < 15000) return settingsCache.map;
  const { data } = await supabase.from('app_settings').select('key, value');
  const map = {};
  for (const row of data || []) map[row.key] = row.value;
  settingsCache = { at: Date.now(), map };
  return map;
}

export function mpesaBase(env) {
  const explicit = process.env.MPESA_BASE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const mode = env || process.env.MPESA_ENV || 'sandbox';
  return mode === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
}

export async function getMpesaConfig() {
  const settings = await loadSettings();
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  const shortcode = process.env.MPESA_SHORTCODE || settings.mpesa_shortcode || SANDBOX_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY || settings.mpesa_passkey || SANDBOX_PASSKEY;
  const env = process.env.MPESA_ENV || settings.mpesa_env || 'sandbox';
  const missing = [];
  if (!consumerKey) missing.push('MPESA_CONSUMER_KEY');
  if (!consumerSecret) missing.push('MPESA_CONSUMER_SECRET');
  return {
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
    env,
    missing,
    ready: Boolean(consumerKey && consumerSecret && shortcode && passkey),
    host: mpesaBase(env),
  };
}

export function mpesaConfig() {
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  const shortcode = process.env.MPESA_SHORTCODE || SANDBOX_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY || SANDBOX_PASSKEY;
  const missing = [];
  if (!consumerKey) missing.push('MPESA_CONSUMER_KEY');
  if (!consumerSecret) missing.push('MPESA_CONSUMER_SECRET');
  return {
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
    missing,
    ready: Boolean(consumerKey && consumerSecret && shortcode && passkey),
  };
}

export function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function formatMsisdn(phone) {
  let p = String(phone || '').replace(/\D/g, '');
  if (p.startsWith('0') && p.length === 10) p = `254${p.slice(1)}`;
  else if (p.startsWith('7') && p.length === 9) p = `254${p}`;
  else if (p.startsWith('1') && p.length === 9) p = `254${p}`;
  if (/^254(7|1)\d{8}$/.test(p)) return p;
  return null;
}

export async function darajaToken() {
  const cfg = await getMpesaConfig();
  if (!cfg.consumerKey || !cfg.consumerSecret) {
    const err = new Error('M-Pesa consumer key/secret missing from environment.');
    err.code = 'MPESA_CONFIG';
    throw err;
  }
  const auth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
  const r = await fetch(`${cfg.host}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  const j = await r.json();
  if (!j.access_token) {
    const err = new Error(j.error_description || j.errorMessage || 'Could not authenticate with Daraja');
    err.code = 'MPESA_AUTH';
    throw err;
  }
  return { token: j.access_token, cfg };
}

function password(shortcode, passkey, ts) {
  return Buffer.from(`${shortcode}${passkey}${ts}`).toString('base64');
}

export async function stkPush({ amount, phone, deliveryId, callbackUrl }) {
  const { token, cfg } = await darajaToken();
  if (!cfg.ready) {
    const err = new Error('M-Pesa is not fully configured.');
    err.code = 'MPESA_CONFIG';
    throw err;
  }
  const ts = timestamp();
  const body = {
    BusinessShortCode: cfg.shortcode,
    Password: password(cfg.shortcode, cfg.passkey, ts),
    Timestamp: ts,
    TransactionType: process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
    Amount: Math.round(Number(amount)),
    PartyA: phone,
    PartyB: process.env.MPESA_PARTY_B || cfg.shortcode,
    PhoneNumber: phone,
    CallBackURL: callbackUrl,
    AccountReference: `CHAP${deliveryId}`.slice(0, 12),
    TransactionDesc: `ChapChap #${deliveryId}`.slice(0, 13),
  };
  const r = await fetch(`${cfg.host}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!j.CheckoutRequestID) {
    const err = new Error(j.errorMessage || j.CustomerMessage || j.error_description || 'STK Push failed');
    err.code = 'MPESA_STK';
    err.detail = j;
    throw err;
  }
  return j;
}

export async function stkQuery(checkoutRequestId) {
  const { token, cfg } = await darajaToken();
  const ts = timestamp();
  const r = await fetch(`${cfg.host}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: cfg.shortcode,
      Password: password(cfg.shortcode, cfg.passkey, ts),
      Timestamp: ts,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  return r.json();
}

export async function markPaymentPaid(pay, receipt, extra = {}) {
  if (!pay || pay.status === 'paid') return pay;
  const { data: updated, error } = await supabase
    .from('payments')
    .update({
      status: 'paid',
      mpesa_ref: receipt || pay.mpesa_ref || 'MPESA',
    })
    .eq('id', pay.id)
    .select()
    .single();
  if (error) throw error;

  const fare = Number(pay.amount || 0);
  const commission = Math.round(fare * 0.15);
  const partner_earning = fare - commission;

  await supabase
    .from('deliveries')
    .update({
      payment_status: 'paid',
      payment_method: 'mpesa',
      commission,
      partner_earning,
    })
    .eq('id', pay.delivery_id);

  const { data: existing } = await supabase.from('commissions').select('id').eq('delivery_id', pay.delivery_id).maybeSingle();
  if (!existing) {
    await supabase.from('commissions').insert({
      delivery_id: pay.delivery_id,
      amount: commission,
      status: 'pending_delivery',
    });
  } else {
    await supabase.from('commissions').update({ amount: commission }).eq('id', existing.id);
  }

  await notify(
    pay.user_id,
    'Payment received',
    `M-Pesa ${receipt || ''} · KES ${pay.amount} confirmed. ChapChap 15% = KES ${commission}. Partner 85% = KES ${partner_earning}.`,
    'payment'
  );
  await audit(pay.user_id, 'mpesa_paid', 'payment', pay.id, {
    delivery_id: pay.delivery_id,
    receipt,
    amount: pay.amount,
    commission,
    partner_earning,
    ...extra,
  });
  return updated;
}

export async function markPaymentFailed(pay, reason) {
  if (!pay || pay.status === 'paid') return pay;
  const { data } = await supabase
    .from('payments')
    .update({ status: 'failed', mpesa_ref: reason || 'Failed' })
    .eq('id', pay.id)
    .select()
    .single();
  await notify(pay.user_id, 'Payment failed', reason || 'M-Pesa payment was not completed.', 'payment');
  return data;
}

export function invalidateSettings() {
  settingsCache = { at: 0, map: {} };
}
