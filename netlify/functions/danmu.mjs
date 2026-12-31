import { handleRequest } from '../../danmu_api/worker.js';

// p 字段规范化：把 [youku] 这类标签换成数字 uid，避免客户端解析中断
function sanitizeComments(text) {
  try {
    const obj = JSON.parse(text);
    if (obj && Array.isArray(obj.comments)) {
      obj.comments = obj.comments.map(function (c) {
        const arr = String(c.p || '').split(',');
        const time = arr[0] || '0';
        const mode = parseInt(arr[1], 10) || 1;
        const color = parseInt(arr[2], 10) || 16777215;
        let uid = '0';
        for (let i = 3; i < arr.length; i++) {
          if (/^\d+$/.test(arr[i])) { uid = arr[i]; break; }
        }
        return { cid: c.cid || 0, p: time + ',' + mode + ',' + color + ',' + uid, m: String(c.m || '') };
      });
      return JSON.stringify(obj);
    }
  } catch (e) {}
  return text;
}

// 容器内缓存：同一集弹幕反复拉取时直接返回，避免每次 14s 冷算导致电视端超时读回 0 字节
const CACHE = new Map();
const TTL = 10 * 60 * 1000;

function cacheGet(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.t > TTL) { CACHE.delete(key); return null; }
  return hit;
}

function cacheSet(key, status, headersArr, body) {
  if (CACHE.size > 40) CACHE.clear();
  CACHE.set(key, { t: Date.now(), status: status, headers: headersArr, body: body });
}

export default async (req) => {
  // 直接访问函数时路径形如 /.netlify/functions/danmu/libretv-local/api/v2/...，
  // danmu_api 只认 /<token>/api/v2/...，这里把函数前缀去掉
  let u;
  try {
    u = new URL(req.url);
  } catch (e) {
    return new Response('bad url', { status: 400 });
  }
  let path = u.pathname.replace(/^\/\.netlify\/functions\/danmu/, '');
  if (!path.startsWith('/')) path = '/' + path;
  u.pathname = path;
  if (!u.search) {
    // Netlify 有时把查询串保留在原始 url 上，这里保持原样
    u.search = '';
  }

  const newReq = new Request(u.toString(), {
    method: req.method,
    headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body
  });

  const cacheKey = path + (u.search || '');
  if (req.method === 'GET') {
    const hit = cacheGet(cacheKey);
    if (hit) {
      const h = new Headers();
      for (const k in hit.headers) h.set(k, hit.headers[k]);
      return new Response(hit.body, { status: hit.status, headers: h });
    }
  }

  const env = Object.assign({}, process.env || {}, { TOKEN: (process.env && process.env.TOKEN) || 'libretv-local' });
  const ip = (req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'netlify');

  let resp;
  try {
    resp = await handleRequest(newReq, env, 'cloudflare', ip);
  } catch (e) {
    return new Response('danmu-api error: ' + (e && e.message ? e.message : String(e)), {
      status: 500,
      headers: { 'content-type': 'text/plain;charset=UTF-8' }
    });
  }

  const headers = new Headers(resp.headers);
  const ct = headers.get('content-type') || 'text/plain';
  if (!/charset=/i.test(ct)) headers.set('content-type', ct + ';charset=UTF-8');
  headers.delete('content-disposition');

  if (/\/api\/v2\/comment/.test(path)) {
    const txt = await resp.text();
    const out = sanitizeComments(txt);
    if (resp.status === 200 && out && out.length > 200) {
      const hObj = {};
      headers.forEach(function (v, k) { hObj[k] = v; });
      cacheSet(cacheKey, resp.status, hObj, out);
    }
    return new Response(out, { status: resp.status, headers });
  }

  if (resp.status === 200 && req.method === 'GET') {
    const txt = await resp.text();
    if (txt && txt.length < 500000) {
      const hObj = {};
      headers.forEach(function (v, k) { hObj[k] = v; });
      cacheSet(cacheKey, resp.status, hObj, txt);
    }
    return new Response(txt, { status: resp.status, headers });
  }

  return new Response(resp.body, { status: resp.status, headers });
};
