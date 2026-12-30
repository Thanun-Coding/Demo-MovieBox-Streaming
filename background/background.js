'use strict';

importScripts('../shared/storage.js', '../shared/api.js');

const API = self.MovieBoxAPI;
const Store = self.MovieBoxStorage;

API.setTokenFallbackHook(async () => {
  if (!chrome.cookies || !chrome.cookies.get) return '';
  for (const domainUrl of ['https://movieboxwatch.com', 'https://themoviebox.xyz']) {
    try {
      const c = await chrome.cookies.get({ url: domainUrl, name: 'token' });
      if (c && c.value) return c.value;
    } catch {}
  }
  return '';
});

let lastDynamicReferer = '';
API.setRefererHook(async (refererUrl) => {
  if (!refererUrl || refererUrl === lastDynamicReferer) return;
  if (!chrome.declarativeNetRequest || !chrome.declarativeNetRequest.updateDynamicRules) return;
  lastDynamicReferer = refererUrl;
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [2001, 2002, 2003],
    addRules: [
      {
        id: 2001,
        priority: 10,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: refererUrl },
            { header: 'Origin', operation: 'set', value: API.UPSTREAM },
          ],
        },
        condition: {
          urlFilter: 'movieboxwatch.com/wefeed-h5api-bff/subject/play',
          resourceTypes: ['xmlhttprequest', 'other'],
        },
      },
      {
        id: 2002,
        priority: 10,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: refererUrl },
            { header: 'Origin', operation: 'set', value: API.UPSTREAM },
          ],
        },
        condition: {
          urlFilter: 'movieboxwatch.com/wefeed-h5api-bff/subject/download',
          resourceTypes: ['xmlhttprequest', 'other'],
        },
      },
      {
        id: 2003,
        priority: 10,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Referer', operation: 'set', value: refererUrl },
            { header: 'Origin', operation: 'set', value: API.UPSTREAM },
          ],
        },
        condition: {
          urlFilter: 'movieboxwatch.com/wefeed-h5api-bff/subject/caption',
          resourceTypes: ['xmlhttprequest', 'other'],
        },
      },
    ],
  });
});

const detailCache = new Map();
const playCache = new Map();
const DETAIL_TTL_MS = 10 * 60 * 1000;
const PLAY_TTL_MS = 5 * 60 * 1000;

async function syncAdShieldRuleset() {
  try {
    const settings = await Store.getSettings();
    const extOn = settings.extensionEnabled !== false;
    const enabled = extOn && settings.adShieldEnabled !== false;
    if (chrome.declarativeNetRequest && chrome.declarativeNetRequest.updateEnabledRulesets) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        enableRulesetIds: enabled ? ['mb_adblock_rules'] : [],
        disableRulesetIds: enabled ? [] : ['mb_adblock_rules'],
      });
    }
    if (chrome.action && chrome.action.setBadgeText) {
      await chrome.action.setBadgeText({ text: extOn ? '' : 'OFF' });
      if (!extOn && chrome.action.setBadgeBackgroundColor) {
        await chrome.action.setBadgeBackgroundColor({ color: '#64748b' });
      }
    }
  } catch {}
}

chrome.runtime.onInstalled.addListener(() => {
  syncAdShieldRuleset();
  API.syncSsrIndex().catch(() => {});
});
chrome.runtime.onStartup.addListener(() => {
  syncAdShieldRuleset();
  API.syncSsrIndex().catch(() => {});
});

async function handleGetDetail(detailPath, force = false) {
  const dp = Store.parseDetailPath(detailPath) || String(detailPath || '').trim();
  if (!dp) throw new Error('Invalid MovieBox link or detailPath.');
  const cached = !force && detailCache.get(dp);
  if (cached && Date.now() - cached.ts < DETAIL_TTL_MS) return cached.data;
  const data = await API.getDetail(dp);
  if (detailCache.size > 60) detailCache.delete(detailCache.keys().next().value);
  detailCache.set(dp, { ts: Date.now(), data });
  return data;
}

async function handleGetPlay(subjectId, detailPath, season, episode, force = false) {
  const key = `${detailPath}:${season || 0}:${episode || 0}`;
  const cached = !force && playCache.get(key);
  if (cached && Date.now() - cached.ts < PLAY_TTL_MS) return cached.data;
  const data = await API.getPlayStreams(subjectId, detailPath, season, episode);
  if (playCache.size > 80) playCache.delete(playCache.keys().next().value);
  playCache.set(key, { ts: Date.now(), data });
  return data;
}

async function handleFetchSubtitle(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Subtitle HTTP ${res.status}`);
  const srt = await res.text();
  return { srt, vtt: API.srtToVtt(srt) };
}

let nextDlRuleOffset = 0;
async function handlePrepareDownload(url, filename) {
  const parsed = new URL(url);
  const cleanName = API.sanitizeFilename(filename || 'MovieBox_Video.mp4');
  // HTTP header value must be pure ASCII; RFC 5987 filename* carries full Unicode safely
  const asciiName = cleanName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'MovieBox_Video.mp4';
  const encodedUtf8 = encodeURIComponent(cleanName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const disposition = `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedUtf8}`;

  if (chrome.declarativeNetRequest && chrome.declarativeNetRequest.updateDynamicRules) {
    const ruleId = 2010 + (nextDlRuleOffset % 10);
    nextDlRuleOffset += 1;
    const urlPrefix = `${parsed.origin}${parsed.pathname}`;
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [ruleId],
      addRules: [
        {
          id: ruleId,
          priority: 50,
          action: {
            type: 'modifyHeaders',
            requestHeaders: [
              { header: 'Referer', operation: 'set', value: `${API.UPSTREAM}/` },
              { header: 'Origin', operation: 'set', value: API.UPSTREAM },
            ],
            responseHeaders: [
              { header: 'Content-Disposition', operation: 'set', value: disposition },
            ],
          },
          condition: {
            urlFilter: urlPrefix,
            resourceTypes: ['sub_frame', 'main_frame'],
          },
        },
      ],
    });
  }
  return { filename: cleanName };
}

async function handleDispatchDownload(items, returnTabId = 0) {
  const list = Array.isArray(items) ? items.filter((it) => it && /^https:\/\//i.test(String(it.url || ''))) : [];
  if (!list.length) throw new Error('No downloadable files selected.');

  const prepared = [];
  for (const it of list) {
    const res = await handlePrepareDownload(it.url, it.filename);
    prepared.push({ url: it.url, filename: res.filename });
  }

  // Prefer triggering from a real movieboxwatch.com tab so IDM / MDM captures the real https://movieboxwatch.com/ Referer!
  const candidateTabIds = [];
  if (Number(returnTabId) > 0) candidateTabIds.push(Number(returnTabId));
  try {
    const hostTabs = await chrome.tabs.query({
      url: [
        'https://movieboxwatch.com/*',
        'https://themoviebox.xyz/*',
        'https://movieboxonline.net/*',
      ],
    });
    for (const t of hostTabs) {
      if (t.id && !candidateTabIds.includes(t.id)) candidateTabIds.push(t.id);
    }
  } catch {}

  for (const tabId of candidateTabIds) {
    try {
      const resp = await chrome.tabs.sendMessage(tabId, {
        action: 'MB_HOST_TRIGGER_DOWNLOAD',
        items: prepared,
      });
      if (resp && resp.ok) {
        return { ok: true, dispatchedByHost: true, items: prepared };
      }
    } catch {}
  }

  return { ok: true, dispatchedByHost: false, items: prepared };
}

async function handleDownloadSubtitle(url, filename) {
  const { srt } = await handleFetchSubtitle(url);
  const cleanName = API.sanitizeFilename(filename || 'MovieBox_Subtitle.srt');
  // UTF-8 BOM + data URL guarantees chrome.downloads saves clean .srt without Brave multi-download blocking or CDN 429
  const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(`\uFEFF${srt}`)}`;
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url: dataUrl,
        filename: cleanName,
        conflictAction: 'uniquify',
        saveAs: false,
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        resolve({ downloadId, filename: cleanName });
      }
    );
  });
}

async function handleDownloadFile(url, filename) {
  const cleanName = API.sanitizeFilename(filename || 'MovieBox_Video.mp4');
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url,
        filename: `Demo-MovieBox/${cleanName}`,
        conflictAction: 'uniquify',
        saveAs: false,
      },
      (downloadId) => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        resolve({ downloadId, filename: cleanName });
      }
    );
  });
}

function buildPlayerUrl({ detailPath, title = '', season = '', episode = '', modal = false, returnTabId = '' }) {
  const params = new URLSearchParams();
  if (detailPath) params.set('dp', detailPath);
  if (title) params.set('title', title);
  if (season) params.set('se', String(season));
  if (episode) params.set('ep', String(episode));
  if (modal) params.set('modal', '1');
  if (returnTabId) params.set('fromTab', String(returnTabId));
  return chrome.runtime.getURL(`player/player.html?${params.toString()}`);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      switch (msg?.action) {
        case 'MB_GET_DETAIL': {
          const data = await handleGetDetail(msg.detailPath, Boolean(msg.force));
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_GET_PLAY': {
          const data = await handleGetPlay(msg.subjectId, msg.detailPath, msg.season, msg.episode, Boolean(msg.force));
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_SEARCH': {
          const results = await API.searchCatalog(msg.query);
          sendResponse({ ok: true, data: results });
          break;
        }
        case 'MB_TRENDING': {
          const results = await API.getTrending();
          sendResponse({ ok: true, data: results });
          break;
        }
        case 'MB_FETCH_SUBTITLE': {
          const data = await handleFetchSubtitle(msg.url);
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_PREPARE_DOWNLOAD': {
          const data = await handlePrepareDownload(msg.url, msg.filename);
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_DISPATCH_DOWNLOAD': {
          const data = await handleDispatchDownload(msg.items, msg.returnTabId || _sender?.tab?.id || 0);
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_DOWNLOAD_SUBTITLE': {
          const data = await handleDownloadSubtitle(msg.url, msg.filename);
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_DOWNLOAD_FILE': {
          const data = await handleDownloadFile(msg.url, msg.filename);
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_OPEN_STUDIO': {
          const url = buildPlayerUrl({
            detailPath: msg.detailPath,
            title: msg.title || '',
            season: msg.season || '',
            episode: msg.episode || '',
            returnTabId: _sender?.tab?.id || '',
          });
          await chrome.tabs.create({ url });
          sendResponse({ ok: true, url });
          break;
        }
        case 'MB_GO_BACK': {
          const targetId = Number(msg.returnTabId || 0);
          const curId = _sender?.tab?.id;
          let switched = false;
          if (targetId) {
            try {
              await chrome.tabs.update(targetId, { active: true });
              switched = true;
            } catch {}
          }
          if (!switched) {
            const tabs = await chrome.tabs.query({ url: ['https://movieboxwatch.com/*', 'https://themoviebox.xyz/*', 'https://movieboxonline.net/*'] });
            if (tabs.length) {
              await chrome.tabs.update(tabs[0].id, { active: true });
              switched = true;
            } else {
              await chrome.tabs.create({ url: 'https://movieboxwatch.com/' });
            }
          }
          if (curId) {
            try { await chrome.tabs.remove(curId); } catch {}
          }
          sendResponse({ ok: true });
          break;
        }
        case 'MB_PING': {
          const data = await API.pingHealth();
          sendResponse({ ok: true, data });
          break;
        }
        case 'MB_SYNC_RULES': {
          await syncAdShieldRuleset();
          if (msg.reloadMovieBoxTabs) {
            try {
              const tabs = await chrome.tabs.query({
                url: [
                  'https://movieboxwatch.com/*',
                  'https://*.movieboxwatch.com/*',
                  'https://themoviebox.xyz/*',
                  'https://*.themoviebox.xyz/*',
                  'https://movieboxonline.net/*',
                  'https://*.movieboxonline.net/*',
                  'https://moviebox.ph/*',
                  'https://moviebox.ng/*',
                  'https://moviebox.pro/*',
                  'https://fmoviesunblocked.net/*',
                ],
              });
              for (const t of tabs) {
                if (t.id) chrome.tabs.reload(t.id).catch(() => {});
              }
            } catch {}
          }
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ ok: false, error: `Unknown action: ${msg?.action}` });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || String(err) });
    }
  })();
  return true;
});
