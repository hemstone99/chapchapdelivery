import supabase from './db-client.js';

const buckets = new Map();

export function rateLimit(req, res, key, limit = 40, windowMs = 60000) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'anon';
  const id = `${key}:${ip}`;
  const now = Date.now();
  const hit = buckets.get(id) || { n: 0, t: now };
  if (now - hit.t > windowMs) {
    hit.n = 0;
    hit.t = now;
  }
  hit.n += 1;
  buckets.set(id, hit);
  if (hit.n > limit) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return false;
  }
  return true;
}

export async function getAuthUser(req) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export async function getProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function requireUser(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  return user;
}

export async function requireRole(req, res, roles) {
  const user = await requireUser(req, res);
  if (!user) return null;
  const profile = await getProfile(user.id);
  if (!profile || !roles.includes(profile.role)) {
    res.status(403).json({ error: 'Forbidden' });
    return null;
  }
  return { user, profile };
}

export function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export async function notify(userId, title, body, type = 'info') {
  if (!userId) return;
  await supabase.from('notifications').insert({ user_id: userId, title, body, type, is_read: false });
}

export async function audit(userId, action, entity, entityId, meta) {
  try {
    await supabase.from('audit_logs').insert({
      user_id: userId || null,
      action,
      entity,
      entity_id: entityId != null ? String(entityId) : null,
      meta: meta || null,
    });
  } catch (err) {
    console.error('audit skip', err.message);
  }
}
