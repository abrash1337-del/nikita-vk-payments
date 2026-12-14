'use strict';
const crypto = require('crypto');

// Payment notification signature (VK docs): drop `sig`, sort by name, join "name=value",
// append the app secret, md5. Compared in constant time.
function verifyPaymentSig(params, secret) {
  if (!secret) return false;
  const { sig, ...rest } = params;
  if (!sig) return false;
  const str = Object.keys(rest).sort().map(k => k + '=' + rest[k]).join('');
  const expected = crypto.createHash('md5').update(str + secret).digest('hex');
  return safeEq(expected, String(sig).toLowerCase());
}

// Launch params signature (VK docs): keep vk_* params, sort, urlencode, HMAC-SHA256 with the
// app secret, base64url without padding, compare to `sign`.
function launchSign(vkParams, secret) {
  const q = Object.keys(vkParams).sort().map(k => k + '=' + encodeURIComponent(vkParams[k])).join('&');
  return crypto.createHmac('sha256', secret).update(q).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function verifyLaunchParams(search, secret) {
  if (!secret || typeof search !== 'string' || search.length > 4000) return null;
  const sp = new URLSearchParams(search.replace(/^\?/, ''));
  const sign = sp.get('sign'); if (!sign) return null;
  const vk = {}; for (const [k, v] of sp) if (k.startsWith('vk_')) vk[k] = v;
  if (!vk.vk_user_id || !vk.vk_app_id) return null;
  if (!safeEq(launchSign(vk, secret), sign)) return null;
  return { userId: String(vk.vk_user_id), appId: String(vk.vk_app_id) };
}
function safeEq(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
module.exports = { verifyPaymentSig, verifyLaunchParams, launchSign };
