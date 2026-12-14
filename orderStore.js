'use strict';
// Order records in one JSON file (fine for indie volume). NOTE: on Render's free plan the disk is
// wiped on restart/redeploy; an order VK confirmed but the player has not yet collected can be lost
// in that window. VK itself keeps the order; see README "Ограничения".
const fs = require('fs'), path = require('path');
const FILE = process.env.ORDERS_FILE || path.join(__dirname, 'data', 'orders.json');
let queue = Promise.resolve();

function readAll() {
  try { const d = JSON.parse(fs.readFileSync(FILE, 'utf8')); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; }
}
function writeAll(d) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(d), 'utf8'); fs.renameSync(tmp, FILE);
}
function mutate(fn) {
  const run = queue.then(() => { const d = readAll(); const r = fn(d); writeAll(d); return r; });
  queue = run.catch(e => { console.error('[orderStore]', e); });
  return run;
}
const key = (appId, orderId) => appId + ':' + orderId;

const OrderStore = {
  upsertChargeable(o) {
    return mutate(d => {
      const k = key(o.appId, o.orderId), ex = d[k], now = new Date().toISOString();
      d[k] = { appId: o.appId, orderId: o.orderId, userId: o.userId, itemId: o.itemId, itemPrice: o.itemPrice,
        status: ex && (ex.status === 'consumed' || ex.status === 'refunded') ? ex.status : 'chargeable',
        createdAt: ex ? ex.createdAt : now, updatedAt: now, consumedAt: ex ? ex.consumedAt : null };
      return d[k];
    });
  },
  markRefunded(appId, orderId) {
    return mutate(d => { const o = d[key(appId, orderId)]; if (!o) return null; o.status = 'refunded'; o.updatedAt = new Date().toISOString(); return o; });
  },
  findPending(appId, userId, itemId) {
    const m = Object.values(readAll()).filter(o => o.appId === appId && o.userId === userId && o.status === 'chargeable' && (!itemId || o.itemId === itemId));
    m.sort((a, b) => a.createdAt < b.createdAt ? -1 : 1);
    return m[0] || null;
  },
  consume(appId, userId, orderId) {
    return mutate(d => {
      const o = d[key(appId, orderId)];
      if (!o || o.userId !== userId || o.status !== 'chargeable') return null;
      o.status = 'consumed'; o.consumedAt = new Date().toISOString(); o.updatedAt = o.consumedAt; return o;
    });
  }
};
module.exports = { OrderStore };
