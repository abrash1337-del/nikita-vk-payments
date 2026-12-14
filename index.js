'use strict';
// VK Payments backend for several VK mini-games at once.
//  - /vk-payments : VK's server-to-server notifications (get_item, order_status_change).
//  - /api/*       : used by the games to collect a confirmed purchase exactly once.
// Secrets: one env var per game, VK_SECRET_<app_id>=<Защищённый ключ> (never in the repo / client).
const express = require('express');
const { verifyPaymentSig, verifyLaunchParams } = require('./vkSignature');
const { OrderStore } = require('./orderStore');
const { CATALOG } = require('./catalog');

const PORT = process.env.PORT || 3000;
const secretFor = appId => process.env['VK_SECRET_' + String(appId).replace(/\D/g, '')] || '';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://abrash1337-del.github.io').split(',').map(s => s.trim()).filter(Boolean);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

app.use('/api', (req, res, next) => {
  const o = req.headers.origin;
  if (o && ORIGINS.includes(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-VK-Params');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.get('/health', (req, res) => res.json({ ok: true, apps: Object.keys(CATALOG).map(id => ({ id, secret: !!secretFor(id) })) }));

const vkError = (code, msg, critical = true) => ({ error: { error_code: code, error_msg: msg, critical } });

function payments(req, res) {
  const p = { ...req.query, ...req.body };
  const appId = String(p.app_id || '');
  const secret = secretFor(appId), items = CATALOG[appId];
  if (!items || !secret) return res.json(vkError(11, 'unknown app'));
  if (!verifyPaymentSig(p, secret)) return res.json(vkError(10, 'signature mismatch'));
  const type = String(p.notification_type || '').replace(/_test$/, '');
  const item = items[p.item];
  if (type === 'get_item') {
    if (!item) return res.json(vkError(20, 'unknown item'));
    return res.json({ response: { item_id: p.item, title: item.title, price: item.price } });
  }
  if (type === 'order_status_change') {
    const orderId = String(p.order_id || '');
    if (p.status === 'chargeable') {
      if (!item) return res.json(vkError(20, 'unknown item'));
      return OrderStore.upsertChargeable({ appId, orderId, userId: String(p.user_id), itemId: String(p.item), itemPrice: Number(p.item_price) || item.price })
        .then(() => res.json({ response: { order_id: Number(orderId), app_order_id: Number(orderId) } }))
        .catch(() => res.json(vkError(2, 'temporary error', false)));
    }
    if (p.status === 'refunded') {
      return OrderStore.markRefunded(appId, orderId).then(() => res.json({ response: { order_id: Number(orderId) } }))
        .catch(() => res.json(vkError(2, 'temporary error', false)));
    }
    return res.json(vkError(100, 'unsupported status'));
  }
  return res.json(vkError(100, 'unsupported notification_type'));
}
app.get('/vk-payments', payments);
app.post('/vk-payments', payments);

// Identify the player from the signed launch params the game sends (never trust a bare user_id).
function who(req) {
  const search = req.get('x-vk-params') || '';
  const m = /vk_app_id=(\d+)/.exec(search); if (!m) return null;
  return verifyLaunchParams(search, secretFor(m[1]));
}
app.get('/api/orders/pending', async (req, res) => {
  const w = who(req); if (!w || !CATALOG[w.appId]) return res.status(401).json({ error: 'bad launch params' });
  res.json({ order: OrderStore.findPending(w.appId, w.userId, req.query.item ? String(req.query.item) : undefined) });
});
app.post('/api/orders/:orderId/consume', async (req, res) => {
  const w = who(req); if (!w || !CATALOG[w.appId]) return res.status(401).json({ error: 'bad launch params' });
  const o = await OrderStore.consume(w.appId, w.userId, String(req.params.orderId));
  if (!o) return res.status(409).json({ error: 'nothing to consume' });
  res.json({ order: o });
});

if (require.main === module) app.listen(PORT, () => console.log('[vk-payments] :' + PORT));
module.exports = app;
