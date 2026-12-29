(function (root) {
  'use strict';

  const DEFAULT_SETTINGS = {
    extensionEnabled: true,      // Master ON/OFF switch for the entire extension
    openMode: 'modal',           // 'modal' (in-page cinema overlay, instant Back!) | 'studio' (full tab)
    interceptCardClicks: true,   // Stop MovieBox card redirect & launch Pro Player directly
    defaultQuality: '1080p',     // '2160p' | '1080p' | '720p' | '480p'
    defaultSubtitle: 'km',       // 'km' | 'en' | 'off'
    subtitleSize: 'medium',      // legacy
    subStyle: {
      fontFamily: 'default',     // 'default' | 'sans' | 'serif' | 'mono' | 'rounded'
      fontSize: 100,             // 50..250 (%)
      color: '#ffffff',
      fontOpacity: 100,          // 25..100 (%)
      bgColor: '#060912',
      bgOpacity: 75,             // 0..100 (%)
      edgeStyle: 'shadow',       // 'none' | 'shadow' | 'raised' | 'depressed' | 'outline'
      bottomPct: 10,             // 2..85 (% from bottom, free slider!)
      delaySec: 0,
    },
    autoNextEpisode: true,
    adShieldEnabled: true,
    primaryHost: 'https://movieboxwatch.com',
  };

  const STORAGE_KEYS = {
    SETTINGS: 'mb_settings_v1',
    HISTORY: 'mb_history_v1',
    BOOKMARKS: 'mb_bookmarks_v1',
    PROGRESS: 'mb_progress_v1',
  };

  function getStorageArea() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return chrome.storage.local;
    }
    return null;
  }

  async function storageGet(key, fallback) {
    const area = getStorageArea();
    if (!area) return fallback;
    return new Promise((resolve) => {
      area.get([key], (res) => {
        if (chrome.runtime && chrome.runtime.lastError) return resolve(fallback);
        resolve(res && res[key] !== undefined ? res[key] : fallback);
      });
    });
  }

  async function storageSet(key, value) {
    const area = getStorageArea();
    if (!area) return;
    return new Promise((resolve) => {
      area.set({ [key]: value }, () => resolve());
    });
  }

  async function getSettings() {
    const saved = await storageGet(STORAGE_KEYS.SETTINGS, {});
    return Object.assign({}, DEFAULT_SETTINGS, saved || {});
  }

  async function saveSettings(patch) {
    const cur = await getSettings();
    const next = Object.assign({}, cur, patch || {});
    await storageSet(STORAGE_KEYS.SETTINGS, next);
    return next;
  }

  async function getHistory() {
    const list = await storageGet(STORAGE_KEYS.HISTORY, []);
    return Array.isArray(list) ? list : [];
  }

  async function pushHistory(item) {
    if (!item || !item.detailPath) return [];
    const list = await getHistory();
    const filtered = list.filter((x) => x.detailPath !== item.detailPath);
    filtered.unshift({
      detailPath: String(item.detailPath),
      subjectId: String(item.subjectId || ''),
      title: String(item.title || item.detailPath),
      cover: String(item.cover || ''),
      isSeries: Boolean(item.isSeries),
      season: Number(item.season || (item.isSeries ? 1 : 0)),
      episode: Number(item.episode || (item.isSeries ? 1 : 0)),
      year: String(item.year || ''),
      rating: String(item.rating || ''),
      updatedAt: Date.now(),
    });
    const trimmed = filtered.slice(0, 40);
    await storageSet(STORAGE_KEYS.HISTORY, trimmed);
    return trimmed;
  }

  async function removeHistory(detailPath) {
    const list = await getHistory();
    const next = list.filter((x) => x.detailPath !== detailPath);
    await storageSet(STORAGE_KEYS.HISTORY, next);
    return next;
  }

  async function clearHistory() {
    await storageSet(STORAGE_KEYS.HISTORY, []);
    await storageSet(STORAGE_KEYS.PROGRESS, {});
    return [];
  }

  async function clearBookmarks() {
    await storageSet(STORAGE_KEYS.BOOKMARKS, []);
    return [];
  }

  async function getBookmarks() {
    const list = await storageGet(STORAGE_KEYS.BOOKMARKS, []);
    return Array.isArray(list) ? list : [];
  }

  async function isBookmarked(detailPath) {
    const list = await getBookmarks();
    return list.some((x) => x.detailPath === detailPath);
  }

  async function toggleBookmark(item) {
    if (!item || !item.detailPath) return { saved: false, list: [] };
    const list = await getBookmarks();
    const exists = list.some((x) => x.detailPath === item.detailPath);
    let next;
    if (exists) {
      next = list.filter((x) => x.detailPath !== item.detailPath);
    } else {
      next = [
        {
          detailPath: String(item.detailPath),
          subjectId: String(item.subjectId || ''),
          title: String(item.title || item.detailPath),
          cover: String(item.cover || ''),
          isSeries: Boolean(item.isSeries),
          year: String(item.year || ''),
          rating: String(item.rating || ''),
          savedAt: Date.now(),
        },
        ...list,
      ].slice(0, 80);
    }
    await storageSet(STORAGE_KEYS.BOOKMARKS, next);
    return { saved: !exists, list: next };
  }

  async function getProgress(detailPath, season = 0, episode = 0) {
    const map = await storageGet(STORAGE_KEYS.PROGRESS, {});
    const key = `${detailPath}:${season}:${episode}`;
    return map[key] || null;
  }

  async function saveProgress(detailPath, season, episode, currentTime, duration) {
    if (!detailPath || !Number.isFinite(currentTime) || currentTime < 3) return;
    const map = await storageGet(STORAGE_KEYS.PROGRESS, {});
    const key = `${detailPath}:${season || 0}:${episode || 0}`;
    map[key] = {
      time: Math.floor(currentTime),
      duration: Number.isFinite(duration) ? Math.floor(duration) : 0,
      updatedAt: Date.now(),
    };
    const keys = Object.keys(map);
    if (keys.length > 200) {
      keys.sort((a, b) => (map[a]?.updatedAt || 0) - (map[b]?.updatedAt || 0));
      for (const oldKey of keys.slice(0, keys.length - 150)) delete map[oldKey];
    }
    await storageSet(STORAGE_KEYS.PROGRESS, map);
  }

  function parseDetailPath(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/^mb:/i.test(s)) return s.slice(3).trim();
    try {
      const u = new URL(s);
      const qp = u.searchParams.get('detailPath');
      if (qp) return qp.trim();
      const m = u.pathname.match(/\/(?:en\/)?(?:web\/|spa\/videoPlayPage\/)?(?:detail|movies|tv|series)\/([^/?#]+)/i);
      if (m && m[1]) return decodeURIComponent(m[1]).trim();
    } catch {
      const m = s.match(/\/(?:detail|movies|tv|series)\/([^/?#]+)/i);
      if (m && m[1]) return decodeURIComponent(m[1]).trim();
    }
    if (/^[a-z0-9][a-z0-9-]*-[A-Za-z0-9_-]{5,}$/i.test(s)) return s;
    return null;
  }

  root.MovieBoxStorage = {
    DEFAULT_SETTINGS,
    getSettings,
    saveSettings,
    getHistory,
    pushHistory,
    removeHistory,
    clearHistory,
    getBookmarks,
    isBookmarked,
    toggleBookmark,
    clearBookmarks,
    getProgress,
    saveProgress,
    parseDetailPath,
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
