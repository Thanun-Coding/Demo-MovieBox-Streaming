(function (root) {
  'use strict';

  const UPSTREAM = 'https://movieboxwatch.com';
  const FALLBACK_UPSTREAM = 'https://themoviebox.xyz';
  const UNFILTERED_HOST = 'movieboxonline.net';

  function md5Hex(input) {
    // Pure JS RFC 1321 MD5 so it works identically in MV3 Service Worker & Node.js
    const str = unescape(encodeURIComponent(String(input)));
    const len = str.length;
    const words = [];
    for (let i = 0; i < len; i++) {
      words[i >> 2] |= str.charCodeAt(i) << ((i % 4) * 8);
    }
    words[len >> 2] |= 0x80 << ((len % 4) * 8);
    const totalWords = (((len + 8) >> 6) + 1) << 4;
    words[totalWords - 2] = len * 8;

    let a = 0x67452301;
    let b = 0xefcdab89;
    let c = 0x98badcfe;
    let d = 0x10325476;

    const add = (x, y) => (x + y) | 0;
    const rol = (v, s) => (v << s) | (v >>> (32 - s));
    const cmn = (q, x, y, w, s, t) => add(rol(add(add(x, q), add(w, t)), s), y);
    const ff = (x, y, z, w, m, s, t) => cmn((y & z) | (~y & w), x, y, m, s, t);
    const gg = (x, y, z, w, m, s, t) => cmn((y & w) | (z & ~w), x, y, m, s, t);
    const hh = (x, y, z, w, m, s, t) => cmn(y ^ z ^ w, x, y, m, s, t);
    const ii = (x, y, z, w, m, s, t) => cmn(z ^ (y | ~w), x, y, m, s, t);

    for (let i = 0; i < totalWords; i += 16) {
      const oa = a, ob = b, oc = c, od = d;
      const g = (k) => words[i + k] || 0;
      a = ff(a, b, c, d, g(0), 7, -680876936); d = ff(d, a, b, c, g(1), 12, -389564586);
      c = ff(c, d, a, b, g(2), 17, 606105819); b = ff(b, c, d, a, g(3), 22, -1044525330);
      a = ff(a, b, c, d, g(4), 7, -176418897); d = ff(d, a, b, c, g(5), 12, 1200080426);
      c = ff(c, d, a, b, g(6), 17, -1473231341); b = ff(b, c, d, a, g(7), 22, -45705983);
      a = ff(a, b, c, d, g(8), 7, 1770035416); d = ff(d, a, b, c, g(9), 12, -1958414417);
      c = ff(c, d, a, b, g(10), 17, -42063); b = ff(b, c, d, a, g(11), 22, -1990404162);
      a = ff(a, b, c, d, g(12), 7, 1804603682); d = ff(d, a, b, c, g(13), 12, -40341101);
      c = ff(c, d, a, b, g(14), 17, -1502002290); b = ff(b, c, d, a, g(15), 22, 1236535329);

      a = gg(a, b, c, d, g(1), 5, -165796510); d = gg(d, a, b, c, g(6), 9, -1069501632);
      c = gg(c, d, a, b, g(11), 14, 643717713); b = gg(b, c, d, a, g(0), 20, -373897302);
      a = gg(a, b, c, d, g(5), 5, -701558691); d = gg(d, a, b, c, g(10), 9, 38016083);
      c = gg(c, d, a, b, g(15), 14, -660478335); b = gg(b, c, d, a, g(4), 20, -405537848);
      a = gg(a, b, c, d, g(9), 5, 568446438); d = gg(d, a, b, c, g(14), 9, -1019803690);
      c = gg(c, d, a, b, g(3), 14, -187363961); b = gg(b, c, d, a, g(8), 20, 1163531501);
      a = gg(a, b, c, d, g(13), 5, -1444681467); d = gg(d, a, b, c, g(2), 9, -51403784);
      c = gg(c, d, a, b, g(7), 14, 1735328473); b = gg(b, c, d, a, g(12), 20, -1926607734);

      a = hh(a, b, c, d, g(5), 4, -378558); d = hh(d, a, b, c, g(8), 11, -2022574463);
      c = hh(c, d, a, b, g(11), 16, 1839030562); b = hh(b, c, d, a, g(14), 23, -35309556);
      a = hh(a, b, c, d, g(1), 4, -1530992060); d = hh(d, a, b, c, g(4), 11, 1272893353);
      c = hh(c, d, a, b, g(7), 16, -155497632); b = hh(b, c, d, a, g(10), 23, -1094730640);
      a = hh(a, b, c, d, g(13), 4, 681279174); d = hh(d, a, b, c, g(0), 11, -358537222);
      c = hh(c, d, a, b, g(3), 16, -722521979); b = hh(b, c, d, a, g(6), 23, 76029189);
      a = hh(a, b, c, d, g(9), 4, -640364487); d = hh(d, a, b, c, g(12), 11, -421815835);
      c = hh(c, d, a, b, g(15), 16, 530742520); b = hh(b, c, d, a, g(2), 23, -995338651);

      a = ii(a, b, c, d, g(0), 6, -198630844); d = ii(d, a, b, c, g(7), 10, 1126891415);
      c = ii(c, d, a, b, g(14), 15, -1416354905); b = ii(b, c, d, a, g(5), 21, -57434055);
      a = ii(a, b, c, d, g(12), 6, 1700485571); d = ii(d, a, b, c, g(3), 10, -1894986606);
      c = ii(c, d, a, b, g(10), 15, -1051523); b = ii(b, c, d, a, g(1), 21, -2054922799);
      a = ii(a, b, c, d, g(8), 6, 1873313359); d = ii(d, a, b, c, g(15), 10, -30611744);
      c = ii(c, d, a, b, g(6), 15, -1560198380); b = ii(b, c, d, a, g(13), 21, 1309151649);
      a = ii(a, b, c, d, g(4), 6, -145523070); d = ii(d, a, b, c, g(11), 10, -1120210379);
      c = ii(c, d, a, b, g(2), 15, 718787259); b = ii(b, c, d, a, g(9), 21, -343485551);

      a = add(a, oa); b = add(b, ob); c = add(c, oc); d = add(d, od);
    }

    const toHex = (n) => {
      let s = '';
      for (let j = 0; j < 4; j++) s += ((n >> (j * 8)) & 0xff).toString(16).padStart(2, '0');
      return s;
    };
    return toHex(a) + toHex(b) + toHex(c) + toHex(d);
  }

  function makeClientToken() {
    const ts = String(Math.floor(Date.now() / 1000));
    const rev = ts.split('').reverse().join('');
    return `${ts},${md5Hex(rev)}`;
  }

  function isDecoyStream(st) {
    if (!st || !st.url) return true;
    const id = String(st.id || '').trim();
    const res = String(st.resolutions || st.resolution || '').trim();
    const dur = Number(st.duration || 0);
    const url = String(st.url || '');
    // MovieBox anti-scraper decoy: id="1", empty resolution, ~23s clip under /other/
    return id === '1' && !res && dur > 0 && dur <= 30 && /\/other\//i.test(url);
  }

  function subLangCode(lan, lanName = '') {
    const raw = String(lan || '').trim().toLowerCase();
    const name = String(lanName || '').trim().toLowerCase();
    const both = `${raw} ${name}`;
    if (raw === 'km' || raw === 'kh' || both.includes('khmer') || both.includes('ខ្មែរ')) return 'km';
    if (raw === 'en' || raw.startsWith('en-') || raw.startsWith('en_') || both.includes('english')) return 'en';
    if (raw === 'th' || both.includes('thai') || both.includes('ไทย')) return 'th';
    if (raw === 'vi' || both.includes('vietnam') || both.includes('tiếng việt')) return 'vi';
    if (raw.startsWith('zh') || both.includes('chinese') || both.includes('中文')) return raw.startsWith('zh') ? raw.replace(/[^a-z0-9_-]/g, '') : 'zh';
    if (raw === 'id' || raw === 'in' || both.includes('indo')) return 'id';
    if (raw === 'ms' || both.includes('malay')) return 'ms';
    if (raw === 'es' || both.includes('español') || both.includes('spanish')) return 'es';
    if (raw === 'fr' || both.includes('français') || both.includes('french')) return 'fr';
    if (raw === 'pt' || both.includes('português') || both.includes('portuguese')) return 'pt';
    if (raw === 'ru' || both.includes('русский') || both.includes('russian')) return 'ru';
    if (raw === 'ar' || both.includes('العربية') || both.includes('arabic')) return 'ar';
    if (raw === 'ko' || both.includes('한국어') || both.includes('korean')) return 'ko';
    if (raw === 'ja' || both.includes('日本語') || both.includes('japanese')) return 'ja';
    if (raw === 'tl' || raw === 'fil' || both.includes('filipino') || both.includes('tagalog')) return 'tl';
    const clean = raw.replace(/[^a-z0-9_-]/g, '').slice(0, 8);
    return clean || 'sub';
  }

  function srtToVtt(srtText) {
    const clean = String(srtText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim();
    if (!clean) return 'WEBVTT\n\n';
    if (/^WEBVTT/i.test(clean)) return clean;
    // Convert SRT timestamps 00:00:01,234 --> 00:00:04,567 to WebVTT 00:00:01.234 --> 00:00:04.567
    const body = clean.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return `WEBVTT\n\n${body}\n`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.round(n / 1024)} KB`;
  }

  function sanitizeFilename(str, fallback = 'MovieBox') {
    const cleaned = String(str || '')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/\s+/g, ' ')
      .trim();
    return (cleaned || fallback).slice(0, 96);
  }

  function decodeNuxtPayload(html) {
    const m = String(html || '').match(/id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
    if (!m) return null;
    let arr;
    try { arr = JSON.parse(m[1]); } catch { return null; }
    if (!Array.isArray(arr) || !arr.length) return null;
    const cache = new Map();
    const resolve = (idx, depth = 0) => {
      if (depth > 14 || typeof idx !== 'number' || idx < 0 || idx >= arr.length) return idx;
      if (cache.has(idx)) return cache.get(idx);
      const v = arr[idx];
      if (Array.isArray(v)) {
        if (['Reactive', 'ShallowReactive', 'Ref', 'ShallowRef', 'EmptyRef'].includes(v[0])) {
          const out = resolve(v[1], depth + 1);
          cache.set(idx, out);
          return out;
        }
        const out = [];
        cache.set(idx, out);
        for (const x of v) out.push(resolve(x, depth + 1));
        return out;
      }
      if (v && typeof v === 'object') {
        const out = {};
        cache.set(idx, out);
        for (const [k, val] of Object.entries(v)) out[k] = resolve(val, depth + 1);
        return out;
      }
      return v;
    };
    return resolve(0, 0);
  }

  function extractSubjectFromNuxt(root, detailPath) {
    if (!root || typeof root !== 'object') return null;
    const visited = new Set();
    let found = null;
    const walk = (node, depth = 0) => {
      if (found || depth > 10 || !node || typeof node !== 'object' || visited.has(node)) return;
      visited.add(node);
      if (node.subjectId && (node.detailPath === detailPath || !detailPath)) {
        found = node;
        return;
      }
      if (Array.isArray(node)) {
        for (const x of node) walk(x, depth + 1);
      } else {
        for (const val of Object.values(node)) walk(val, depth + 1);
      }
    };
    walk(root, 0);
    return found;
  }

  let guestToken = '';
  let guestTokenTs = 0;
  let tokenFallbackHook = null;

  function setTokenFallbackHook(fn) {
    tokenFallbackHook = typeof fn === 'function' ? fn : null;
  }

  async function ensureGuestToken(force = false) {
    if (!force && guestToken && Date.now() - guestTokenTs < 6 * 3600 * 1000) return guestToken;
    try {
      const res = await fetch(`${UPSTREAM}/wefeed-h5api-bff/country-code`, {
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Client-Info': JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Phnom_Penh' }),
          'X-Client-Token': makeClientToken(),
          'X-Request-Lang': 'en',
        },
        signal: AbortSignal.timeout(10000),
      });
      const xUser = res.headers.get('x-user');
      if (xUser) {
        const parsed = JSON.parse(xUser);
        if (parsed?.token) {
          guestToken = parsed.token;
          guestTokenTs = Date.now();
          return guestToken;
        }
      }
    } catch {}
    // Fallback: read MovieBox's "token" cookie via chrome.cookies in MV3
    if (tokenFallbackHook) {
      try {
        const cookieTok = await tokenFallbackHook();
        if (cookieTok) {
          guestToken = cookieTok;
          guestTokenTs = Date.now();
        }
      } catch {}
    }
    return guestToken;
  }

  let refererHook = null;
  function setRefererHook(fn) {
    refererHook = typeof fn === 'function' ? fn : null;
  }

  async function apiRequest(apiPath, { method = 'GET', body = null, referer = `${UPSTREAM}/`, useAuth = false, unfiltered = false, retry = true } = {}) {
    if (refererHook && referer && !unfiltered) {
      try { await refererHook(referer); } catch {}
    }
    const token = useAuth ? await ensureGuestToken() : '';
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Client-Info': JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Phnom_Penh' }),
      'X-Request-Lang': 'en',
      'x-fetch-thief1': 'everyday1\u00a0',
      'x-fetc-url': 'h5sec\u00a0',
      'x-fetch-thief': 'everyday\u00a0',
    };
    // Note: in Node.js tests, set Referer/Origin directly; in MV3 Chrome, DNR rules set them.
    // X-Forwarded-Host is allowed directly in Fetch too, so always set it when unfiltered!
    if (unfiltered) headers['X-Forwarded-Host'] = UNFILTERED_HOST;
    if (typeof process !== 'undefined' && process.versions && process.versions.node) {
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
      headers.Referer = unfiltered ? `https://${UNFILTERED_HOST}/` : referer;
      headers.Origin = unfiltered ? `https://${UNFILTERED_HOST}` : UPSTREAM;
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    else headers['X-Client-Token'] = makeClientToken();

    let reqPath = apiPath;
    if (unfiltered && !/[?&]host=/i.test(reqPath)) {
      reqPath += `${reqPath.includes('?') ? '&' : '?'}host=${encodeURIComponent(UNFILTERED_HOST)}`;
    }

    const opts = { method, headers, credentials: 'include', signal: AbortSignal.timeout(8500) };
    if (body !== null) opts.body = typeof body === 'string' ? body : JSON.stringify(body);

    const res = await fetch(`${UPSTREAM}${reqPath}`, opts);
    const xUser = res.headers.get('x-user');
    if (xUser) {
      try {
        const p = JSON.parse(xUser);
        if (p?.token) { guestToken = p.token; guestTokenTs = Date.now(); }
      } catch {}
    }
    if ((res.status === 400 || res.status === 401) && retry && useAuth) {
      await ensureGuestToken(true);
      return apiRequest(apiPath, { method, body, referer, useAuth, unfiltered, retry: false });
    }
    const text = await res.text();
    const parsed = JSON.parse(text);
    if ((parsed?.code === 400 || parsed?.code === 401) && retry && useAuth) {
      await ensureGuestToken(true);
      return apiRequest(apiPath, { method, body, referer, useAuth, unfiltered, retry: false });
    }
    return parsed;
  }

  async function getDetail(detailPath) {
    const dp = String(detailPath || '').trim();
    if (!dp) throw new Error('Missing MovieBox detailPath');

    let j = null;
    try {
      j = await apiRequest(`/wefeed-h5api-bff/detail?detailPath=${encodeURIComponent(dp)}`, { unfiltered: true });
    } catch {}

    let sub = j?.data?.subject;
    let resource = j?.data?.resource;
    let stars = Array.isArray(j?.data?.stars) ? j.data.stars : [];

    if (!sub || !sub.subjectId) {
      try {
        j = await apiRequest(`/wefeed-h5api-bff/detail?detailPath=${encodeURIComponent(dp)}`, { useAuth: true });
        sub = j?.data?.subject;
        resource = j?.data?.resource;
        stars = Array.isArray(j?.data?.stars) ? j.data.stars : [];
      } catch {}
    }

    // Fallback: scrape __NUXT_DATA__ SSR payload from detail page for webHighRisk blockbusters
    if (!sub || !sub.subjectId) {
      for (const host of [UPSTREAM, FALLBACK_UPSTREAM]) {
        try {
          const html = await fetch(`${host}/detail/${encodeURIComponent(dp)}`, { signal: AbortSignal.timeout(9000) }).then((r) => (r.ok ? r.text() : ''));
          if (!html) continue;
          const root = decodeNuxtPayload(html);
          const ssrSub = extractSubjectFromNuxt(root, dp);
          if (ssrSub && ssrSub.subjectId) {
            sub = ssrSub;
            resource = null;
            break;
          }
        } catch {}
      }
    }

    if (!sub || !sub.subjectId) {
      throw new Error(`MovieBox title "${dp}" not found.`);
    }

    const isSeries = Number(sub.subjectType) === 2 || Number(sub.subjectType) === 7;
    const seasons = [];
    if (isSeries && Array.isArray(resource?.seasons) && resource.seasons.length) {
      for (const s of resource.seasons) {
        const seNum = Number(s.se) || 1;
        const maxEp = Number(s.maxEp) || 1;
        seasons.push({ season: seNum, episodeCount: maxEp });
      }
    } else if (isSeries) {
      const seCount = Math.max(1, Number(sub.maxSe || sub.season || 1));
      const epCount = Math.max(1, Number(sub.maxEp || sub.totalEpisode || 1));
      for (let s = 1; s <= seCount; s++) {
        seasons.push({ season: s, episodeCount: s === 1 ? epCount : 1 });
      }
    }

    const genres = typeof sub.genre === 'string'
      ? sub.genre.split(',').map((g) => g.trim()).filter(Boolean)
      : Array.isArray(sub.genre) ? sub.genre : [];

    return {
      detailPath: dp,
      subjectId: String(sub.subjectId),
      title: String(sub.title || dp).trim(),
      description: String(sub.description || '').trim(),
      cover: String(sub.cover?.url || sub.stills?.url || '').trim(),
      backdrop: String(sub.stills?.url || sub.cover?.url || '').trim(),
      releaseDate: String(sub.releaseDate || '').trim(),
      year: sub.releaseDate ? String(sub.releaseDate).slice(0, 4) : '',
      rating: sub.imdbRatingValue && Number(sub.imdbRatingValue) > 0 ? String(sub.imdbRatingValue) : '',
      country: String(sub.countryName || '').trim(),
      genres,
      isSeries,
      hasResource: sub.hasResource !== false,
      seasons,
      stars: stars.slice(0, 6).map((st) => ({
        name: String(st?.name || '').trim(),
        character: String(st?.character || '').trim(),
        avatar: String(st?.avatarUrl || '').trim(),
      })).filter((x) => x.name),
    };
  }

  async function getPlayStreams(subjectId, detailPath, season = 0, episode = 0) {
    const candidates = [[Number(season) || 0, Number(episode) || 0]];
    if (candidates[0][0] === 0 && candidates[0][1] === 0) candidates.push([1, 1]);
    else if (candidates[0][0] === 1 && candidates[0][1] === 1) candidates.push([0, 0]);

    let rawStreams = [];
    let hasResource = true;

    const playRef = `${UPSTREAM}/movies/${detailPath}`;
    for (const [se, ep] of candidates) {
      for (const useAuth of [false, true]) {
        try {
          const playRes = await apiRequest(
            `/wefeed-h5api-bff/subject/play?subjectId=${encodeURIComponent(subjectId)}&se=${encodeURIComponent(se)}&ep=${encodeURIComponent(ep)}&detailPath=${encodeURIComponent(detailPath)}&streamSignType=0&seep=all`,
            { referer: playRef, useAuth }
          );
          if (playRes?.data?.hasResource === false) hasResource = false;
          const valid = (playRes?.data?.streams || []).filter((st) => st && st.url && !isDecoyStream(st));
          if (valid.length) {
            rawStreams = valid;
            hasResource = true;
            break;
          }
        } catch {}
      }
      if (rawStreams.length) break;

      // Fallback: /subject/download
      try {
        const dlRes = await apiRequest(
          `/wefeed-h5api-bff/subject/download?subjectId=${encodeURIComponent(subjectId)}&se=${encodeURIComponent(se)}&ep=${encodeURIComponent(ep)}&detailPath=${encodeURIComponent(detailPath)}&link=download`,
          { referer: playRef, useAuth: false }
        );
        if (dlRes?.data?.hasResource === false) hasResource = false;
        const dls = (dlRes?.data?.downloads || [])
          .filter((d) => d && d.url && !isDecoyStream(d))
          .map((d) => ({
            id: d.id,
            url: d.url,
            resolutions: String(d.resolution || d.resolutions || '720'),
            size: d.size,
            duration: d.duration,
            codecName: d.codecName || 'h264',
            format: 'MP4',
          }));
        if (dls.length) {
          rawStreams = dls;
          hasResource = true;
          break;
        }
      } catch {}
    }

    if (!rawStreams.length) {
      throw new Error(
        hasResource
          ? 'No playable full stream returned by MovieBox for this episode.'
          : 'No video uploaded on MovieBox yet for this title (Coming Soon).'
      );
    }

    const codecRank = (st) => {
      const sig = `${st.codecName || st.codec || st.format || ''} ${st.url || ''}`.toLowerCase();
      if (/avc|h264|h\.264/.test(sig)) return 3;
      if (/hevc|h265|h\.265|hvc1|hev1|av01|av1/.test(sig)) return 1;
      return 2;
    };

    const streams = rawStreams
      .map((st) => {
        const resNum = parseInt(String(st.resolutions || st.resolution || '720'), 10) || 720;
        return {
          id: String(st.id || ''),
          url: String(st.url),
          resolution: resNum,
          label: resNum >= 2160 ? '4K 2160p' : `${resNum}p`,
          sizeBytes: Number(st.size || 0),
          sizeLabel: formatBytes(st.size),
          durationSec: Number(st.duration || 0),
          codec: String(st.codecName || 'h264').toUpperCase(),
          codecScore: codecRank(st),
        };
      })
      .sort((a, b) => (b.resolution - a.resolution) || (b.codecScore - a.codecScore));

    // Fetch subtitles for the primary stream ID
    const primaryWithId = streams.find((s) => s.id) || streams[0];
    let subtitles = [];
    if (primaryWithId?.id) {
      try {
        const capRes = await apiRequest(
          `/wefeed-h5api-bff/subject/caption?format=MP4&id=${encodeURIComponent(primaryWithId.id)}&subjectId=${encodeURIComponent(subjectId)}`,
          { referer: playRef, useAuth: false }
        );
        const capsRaw = Array.isArray(capRes?.data?.captions) ? capRes.data.captions : [];
        const seen = new Set();
        subtitles = capsRaw
          .filter((c) => c && c.url)
          .map((c) => {
            const lang = subLangCode(c.lan, c.lanName);
            const prio = lang === 'km' ? 0 : lang === 'en' ? 1 : 2;
            return {
              lang,
              label: String(c.lanName || c.lan || lang.toUpperCase()).trim(),
              url: String(c.url),
              prio,
            };
          })
          .sort((a, b) => a.prio - b.prio || a.label.localeCompare(b.label))
          .filter((c) => {
            const key = `${c.lang}:${c.label.toLowerCase()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .map(({ lang, label, url }) => ({ lang, label, url }));
      } catch {}
    }

    return { streams, subtitles };
  }

  // Live SSR Subject Index (caches webHighRisk 2026 blockbusters & catalog from live site pages!)
  const ssrIndex = new Map();
  let ssrIndexTs = 0;
  let ssrSyncPromise = null;

  function collectSubjectsFromNuxt(root) {
    if (!root || typeof root !== 'object') return;
    const visited = new Set();
    const walk = (node, depth = 0) => {
      if (depth > 11 || !node || typeof node !== 'object' || visited.has(node)) return;
      visited.add(node);
      if (node.detailPath && node.subjectId && node.title) {
        const dp = String(node.detailPath).trim();
        if (dp && !ssrIndex.has(dp)) {
          ssrIndex.set(dp, {
            detailPath: dp,
            subjectId: String(node.subjectId),
            subjectType: Number(node.subjectType) || 1,
            title: String(node.title).trim(),
            cover: node.cover?.url ? { url: node.cover.url } : (node.image?.url ? { url: node.image.url } : null),
            stills: node.stills?.url ? { url: node.stills.url } : null,
            releaseDate: String(node.releaseDate || ''),
            imdbRatingValue: String(node.imdbRatingValue || ''),
            hasResource: node.hasResource !== false,
          });
        }
      }
      if (Array.isArray(node)) {
        for (const x of node) walk(x, depth + 1);
      } else {
        for (const val of Object.values(node)) walk(val, depth + 1);
      }
    };
    walk(root, 0);
  }

  async function syncSsrIndex(force = false) {
    if (!force && ssrIndexTs && Date.now() - ssrIndexTs < 10 * 60 * 1000 && ssrIndex.size > 40) {
      return ssrIndex.size;
    }
    if (!force && ssrSyncPromise) return ssrSyncPromise;
    ssrSyncPromise = (async () => {
      const routes = ['/', '/web/movie', '/web/tv-series', '/web/animated-series', '/web/midnight', '/ranking-list'];
      await Promise.allSettled(
        routes.map(async (route) => {
          try {
            const html = await fetch(`${UPSTREAM}${route}`, { signal: AbortSignal.timeout(5500) }).then((r) => (r.ok ? r.text() : ''));
            if (!html) return;
            const root = decodeNuxtPayload(html);
            collectSubjectsFromNuxt(root);
          } catch {}
        })
      );
      if (ssrIndex.size > 0) ssrIndexTs = Date.now();
      return ssrIndex.size;
    })();
    try {
      return await ssrSyncPromise;
    } finally {
      ssrSyncPromise = null;
    }
  }

  async function searchCatalog(query) {
    const q = String(query || '').trim();
    if (!q) return [];
    await ensureGuestToken(false);

    const parseItems = (res) => {
      if (!res || typeof res !== 'object') return [];
      return Array.isArray(res?.data?.items)
        ? res.data.items
        : Array.isArray(res?.data?.subjectList)
          ? res.data.subjectList
          : [];
    };

    // Run Unfiltered Page 1 + Page 2 + SSR Blockbuster Index in parallel so ALL movies (including DMCA/2026 hits) appear!
    let lastErr = null;
    const [p1Res, p2Res, stdRes] = await Promise.all([
      apiRequest('/wefeed-h5api-bff/subject/search', {
        method: 'POST',
        body: { keyword: q, page: 1, perPage: 24, subjectType: 0 },
        useAuth: true,
        unfiltered: true,
      }).catch((e) => { lastErr = e; return null; }),
      apiRequest('/wefeed-h5api-bff/subject/search', {
        method: 'POST',
        body: { keyword: q, page: 2, perPage: 24, subjectType: 0 },
        useAuth: true,
        unfiltered: true,
      }).catch(() => null),
      apiRequest('/wefeed-h5api-bff/subject/search', {
        method: 'POST',
        body: { keyword: q, page: 1, perPage: 24, subjectType: 0 },
        useAuth: true,
        unfiltered: false,
      }).catch(() => null),
      syncSsrIndex().catch(() => 0),
    ]);

    const qNorm = q.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    const qTokens = qNorm.split(' ').filter((w) => w.length >= 2);
    const scoreTitle = (title, dpStr = '') => {
      const tNorm = String(title || '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
      const dpNorm = String(dpStr || '').toLowerCase().replace(/-/g, ' ');
      if (!tNorm) return 99;
      if (tNorm === qNorm) return 0;
      if (tNorm.startsWith(qNorm)) return 1;
      if (tNorm.includes(qNorm) || dpNorm.includes(qNorm)) return 2;
      if (qTokens.length > 1 && qTokens.every((tk) => tNorm.includes(tk))) return 3;
      if (qTokens.length >= 1 && qTokens.filter((tk) => tNorm.includes(tk)).length >= Math.ceil(qTokens.length * 0.6)) return 4;
      return 10;
    };

    const ssrMatches = [];
    for (const sub of ssrIndex.values()) {
      if (scoreTitle(sub.title, sub.detailPath) <= 3) ssrMatches.push(sub);
    }

    const combined = [...parseItems(p1Res), ...parseItems(p2Res), ...parseItems(stdRes), ...ssrMatches];
    if (!combined.length && lastErr) throw lastErr;

    const bestByDp = new Map();
    for (let i = 0; i < combined.length; i++) {
      const it = combined[i];
      const dp = String(it?.detailPath || '').trim();
      if (!dp) continue;
      const title = String(it?.title || dp).trim();
      const sc = scoreTitle(title, dp);
      const noRes = it?.hasResource === false ? 1 : 0;
      const isDub = /\[(?:hindi|tagalog|filipino|urdu|bengali|punjabi|cam)/i.test(title) ? 1 : 0;
      const prev = bestByDp.get(dp);
      if (!prev || sc < prev.sc || (sc === prev.sc && noRes < prev.noRes)) {
        const st = Number(it?.subjectType);
        bestByDp.set(dp, {
          sc,
          noRes,
          isDub,
          idx: prev ? prev.idx : i,
          date: String(it?.releaseDate || ''),
          card: {
            detailPath: dp,
            subjectId: String(it?.subjectId || ''),
            title,
            cover: String(it?.cover?.url || it?.stills?.url || '').trim(),
            year: it?.releaseDate ? String(it.releaseDate).slice(0, 4) : '',
            rating: it?.imdbRatingValue && Number(it.imdbRatingValue) > 0 ? String(it.imdbRatingValue) : '',
            isSeries: st === 2 || st === 7,
            typeLabel: st === 2 ? 'TV Series' : st === 7 ? 'Short Drama' : 'Movie',
            hasResource: it?.hasResource !== false,
          },
        });
      }
    }

    const ranked = Array.from(bestByDp.values()).sort((a, b) =>
      a.sc - b.sc ||
      a.noRes - b.noRes ||
      a.isDub - b.isDub ||
      (a.sc <= 3 ? (a.idx - b.idx) : b.date.localeCompare(a.date))
    );
    return ranked.slice(0, 40).map((x) => x.card);
  }

  async function getTrending() {
    await ensureGuestToken(false);
    const res = await apiRequest('/wefeed-h5api-bff/subject/trending?page=1&perPage=18', {
      useAuth: true,
      unfiltered: true,
    });
    const raw = Array.isArray(res?.data?.subjectList) ? res.data.subjectList : Array.isArray(res?.data?.items) ? res.data.items : [];
    const seen = new Set();
    const out = [];
    for (const it of raw) {
      const dp = String(it?.detailPath || '').trim();
      if (!dp || seen.has(dp) || it?.hasResource === false) continue;
      seen.add(dp);
      const st = Number(it?.subjectType);
      out.push({
        detailPath: dp,
        subjectId: String(it?.subjectId || ''),
        title: String(it?.title || dp).trim(),
        cover: String(it?.cover?.url || it?.stills?.url || '').trim(),
        year: it?.releaseDate ? String(it.releaseDate).slice(0, 4) : '',
        rating: it?.imdbRatingValue && Number(it.imdbRatingValue) > 0 ? String(it.imdbRatingValue) : '',
        isSeries: st === 2 || st === 7,
        typeLabel: st === 2 ? 'TV Series' : st === 7 ? 'Short Drama' : 'Movie',
        hasResource: true,
      });
    }
    return out.slice(0, 16);
  }

  async function pingHealth() {
    const t0 = Date.now();
    try {
      const res = await fetch(`${UPSTREAM}/wefeed-h5api-bff/country-code`, {
        headers: { Accept: 'application/json', 'X-Client-Token': makeClientToken() },
        signal: AbortSignal.timeout(7000),
      });
      return { ok: res.ok || res.status < 500, status: res.status, latencyMs: Date.now() - t0 };
    } catch (err) {
      return { ok: false, status: 0, latencyMs: Date.now() - t0, error: err?.message || 'Offline' };
    }
  }

  root.MovieBoxAPI = {
    UPSTREAM,
    FALLBACK_UPSTREAM,
    UNFILTERED_HOST,
    md5Hex,
    makeClientToken,
    isDecoyStream,
    subLangCode,
    srtToVtt,
    formatBytes,
    sanitizeFilename,
    setRefererHook,
    setTokenFallbackHook,
    getDetail,
    getPlayStreams,
    syncSsrIndex,
    searchCatalog,
    getTrending,
    pingHealth,
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
