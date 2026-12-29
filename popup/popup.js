(function () {
  'use strict';

  const Store = globalThis.MovieBoxStorage;

  const els = {
    livePill: document.getElementById('live-pill'),
    btnMasterPower: document.getElementById('btn-master-power'),
    powerLabel: document.getElementById('power-label'),
    tabNav: document.getElementById('tab-nav'),
    btnOpenMb: document.getElementById('btn-open-mb'),
    btnToggleIntercept: document.getElementById('btn-toggle-intercept'),
    interceptDot: document.getElementById('intercept-dot'),
    interceptLabel: document.getElementById('intercept-label'),
    urlInput: document.getElementById('url-input'),
    btnPlayUrl: document.getElementById('btn-play-url'),
    libSubtabs: document.getElementById('lib-subtabs'),
    btnClearLib: document.getElementById('btn-clear-lib'),
    libraryList: document.getElementById('library-list'),
    searchInput: document.getElementById('search-input'),
    btnSearch: document.getElementById('btn-search'),
    searchResults: document.getElementById('search-results'),
    segOpenMode: document.getElementById('seg-open-mode'),
    segQuality: document.getElementById('seg-quality'),
    segSub: document.getElementById('seg-sub'),
    swIntercept: document.getElementById('sw-intercept'),
    swAutoNext: document.getElementById('sw-autonext'),
    swAdShield: document.getElementById('sw-adshield'),
    btnPing: document.getElementById('btn-ping'),
    toast: document.getElementById('popup-toast'),
  };

  let settings = Object.assign({}, Store.DEFAULT_SETTINGS);
  let activeLibTab = 'history';
  let toastTimer = null;
  let searchDebounce = null;
  let trendingLoaded = false;

  function sendBg(payload) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(payload, (res) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!res || !res.ok) return reject(new Error(res?.error || 'Request failed'));
        resolve(res.data);
      });
    });
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
  }

  function openStudio(item) {
    sendBg({
      action: 'MB_OPEN_STUDIO',
      detailPath: item.detailPath,
      title: item.title || '',
      season: item.season || '',
      episode: item.episode || '',
    }).then(() => window.close()).catch((err) => showToast(err.message));
  }

  function renderMediaRows(container, items, emptyText, onRemove = null) {
    container.innerHTML = '';
    if (!items || !items.length) {
      container.innerHTML = `<div class="empty-box">${emptyText}</div>`;
      return;
    }
    for (const it of items) {
      const row = document.createElement('div');
      row.className = 'media-row';
      const epNote = it.isSeries && it.episode ? `S${String(it.season || 1).padStart(2, '0')}E${String(it.episode).padStart(2, '0')}` : (it.typeLabel || (it.isSeries ? 'TV Series' : 'Movie'));
      const subBits = [epNote, it.year, it.rating ? `★ ${it.rating}` : ''].filter(Boolean).join(' · ');
      row.innerHTML = `
        <img class="media-thumb" src="${it.cover || '../icons/icon48.png'}" alt="">
        <div class="media-meta">
          <div class="media-title"></div>
          <div class="media-sub"></div>
        </div>
        <div class="row-actions">
          ${onRemove ? `<button type="button" class="row-del" title="Remove"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>` : ''}
          <button type="button" class="row-play" title="Play in Studio">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </button>
        </div>
      `;
      row.querySelector('.media-title').textContent = it.title || it.detailPath;
      row.querySelector('.media-sub').textContent = subBits;
      if (onRemove) {
        row.querySelector('.row-del').addEventListener('click', (e) => {
          e.stopPropagation();
          onRemove(it);
        });
      }
      row.addEventListener('click', () => openStudio(it));
      container.appendChild(row);
    }
  }

  async function renderLibrary() {
    if (activeLibTab === 'history') {
      const hist = await Store.getHistory();
      els.btnClearLib.hidden = hist.length === 0;
      renderMediaRows(
        els.libraryList,
        hist,
        'No recently watched titles yet. Open MovieBox and click any poster!',
        async (it) => {
          await Store.removeHistory(it.detailPath);
          showToast(`Removed "${it.title || it.detailPath}"`);
          renderLibrary();
        }
      );
    } else {
      const saved = await Store.getBookmarks();
      els.btnClearLib.hidden = saved.length === 0;
      renderMediaRows(
        els.libraryList,
        saved,
        'Your Watchlist is empty. Click Save inside the Studio Player.',
        async (it) => {
          await Store.toggleBookmark(it);
          showToast(`Removed "${it.title || it.detailPath}"`);
          renderLibrary();
        }
      );
    }
  }

  function syncSettingsUI() {
    const extOn = settings.extensionEnabled !== false;
    document.body.classList.toggle('ext-off', !extOn);
    els.btnMasterPower.classList.toggle('on', extOn);
    els.btnMasterPower.classList.toggle('off', !extOn);
    els.btnMasterPower.setAttribute('aria-pressed', String(extOn));
    els.powerLabel.textContent = extOn ? 'ON' : 'OFF';

    const on = Boolean(settings.interceptCardClicks);
    els.interceptDot.classList.toggle('off', !on);
    els.interceptLabel.textContent = on ? 'Direct Click: ON' : 'Direct Click: OFF';

    const setSeg = (el, val) => {
      for (const b of el.querySelectorAll('.seg-btn')) {
        b.classList.toggle('active', b.dataset.val === val);
      }
    };
    setSeg(els.segOpenMode, settings.openMode || 'studio');
    setSeg(els.segQuality, settings.defaultQuality || '1080p');
    setSeg(els.segSub, settings.defaultSubtitle || 'km');

    const setSw = (el, flag) => {
      el.classList.toggle('on', Boolean(flag));
      el.setAttribute('aria-pressed', String(Boolean(flag)));
    };
    setSw(els.swIntercept, settings.interceptCardClicks);
    setSw(els.swAutoNext, settings.autoNextEpisode);
    setSw(els.swAdShield, settings.adShieldEnabled);
  }

  async function updateSetting(patch, opts = {}) {
    settings = await Store.saveSettings(patch);
    syncSettingsUI();
    if ('adShieldEnabled' in patch || 'extensionEnabled' in patch) {
      sendBg({ action: 'MB_SYNC_RULES', reloadMovieBoxTabs: Boolean(opts.reloadTabs) }).catch(() => {});
    }
  }

  async function pingApi(manual = false) {
    els.livePill.textContent = 'Checking...';
    els.livePill.classList.remove('offline');
    try {
      const res = await sendBg({ action: 'MB_PING' });
      if (res.ok) {
        els.livePill.textContent = `Live · ${res.latencyMs}ms`;
        if (manual) showToast(`MovieBox API Online (${res.latencyMs}ms)`);
      } else {
        els.livePill.textContent = 'Offline';
        els.livePill.classList.add('offline');
        if (manual) showToast('MovieBox API did not respond');
      }
    } catch {
      els.livePill.textContent = 'Offline';
      els.livePill.classList.add('offline');
    }
  }

  async function loadTrending() {
    if (trendingLoaded) return;
    els.searchResults.innerHTML = '<div class="empty-box">Loading Trending on MovieBox...</div>';
    try {
      const results = await sendBg({ action: 'MB_TRENDING' });
      trendingLoaded = true;
      renderMediaRows(els.searchResults, results, 'Type any movie or series name above to search.');
    } catch {
      els.searchResults.innerHTML = '<div class="empty-box">Type a movie or TV series name to search MovieBox directly.</div>';
    }
  }

  async function runSearch() {
    const q = els.searchInput.value.trim();
    if (!q) {
      trendingLoaded = false;
      return loadTrending();
    }
    els.searchResults.innerHTML = '<div class="empty-box">Searching MovieBox...</div>';
    try {
      const results = await sendBg({ action: 'MB_SEARCH', query: q });
      renderMediaRows(els.searchResults, results, `No results found for "${q}".`);
    } catch (err) {
      els.searchResults.innerHTML = `<div class="empty-box">Search failed: ${err.message}</div>`;
    }
  }

  // Tab switching
  for (const btn of els.tabNav.querySelectorAll('.tab-btn')) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      for (const b of els.tabNav.querySelectorAll('.tab-btn')) b.classList.toggle('active', b === btn);
      for (const p of document.querySelectorAll('.tab-panel')) p.classList.toggle('active', p.id === `panel-${target}`);
      if (target === 'search') {
        els.searchInput.focus();
        if (!els.searchInput.value.trim()) loadTrending();
      }
    });
  }

  for (const btn of els.libSubtabs.querySelectorAll('.sub-tab')) {
    btn.addEventListener('click', () => {
      activeLibTab = btn.dataset.sub;
      for (const b of els.libSubtabs.querySelectorAll('.sub-tab')) b.classList.toggle('active', b === btn);
      renderLibrary();
    });
  }

  els.btnClearLib.addEventListener('click', async () => {
    if (activeLibTab === 'history') {
      await Store.clearHistory();
      showToast('Cleared Continue Watching');
    } else {
      await Store.clearBookmarks();
      showToast('Cleared Watchlist');
    }
    renderLibrary();
  });

  els.btnMasterPower.addEventListener('click', () => {
    const nextState = settings.extensionEnabled === false;
    updateSetting({ extensionEnabled: nextState }, { reloadTabs: true });
    showToast(nextState ? 'Extension ON · Reloading MovieBox...' : 'Extension OFF · Reloading MovieBox...');
  });

  els.btnOpenMb.addEventListener('click', () => {
    chrome.tabs.create({ url: settings.primaryHost || 'https://movieboxwatch.com/' });
    window.close();
  });

  els.btnToggleIntercept.addEventListener('click', () => {
    updateSetting({ interceptCardClicks: !settings.interceptCardClicks });
  });

  els.btnPlayUrl.addEventListener('click', () => {
    const raw = els.urlInput.value.trim();
    const dp = Store.parseDetailPath(raw);
    if (!dp) return showToast('Paste a valid MovieBox URL or slug');
    openStudio({ detailPath: dp });
  });
  els.urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') els.btnPlayUrl.click();
  });

  els.btnSearch.addEventListener('click', runSearch);
  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(searchDebounce);
      runSearch();
    }
  });
  els.searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    const val = els.searchInput.value.trim();
    if (!val) {
      trendingLoaded = false;
      loadTrending();
      return;
    }
    searchDebounce = setTimeout(runSearch, 420);
  });

  const wireSeg = (el, key) => {
    for (const b of el.querySelectorAll('.seg-btn')) {
      b.addEventListener('click', () => updateSetting({ [key]: b.dataset.val }));
    }
  };
  wireSeg(els.segOpenMode, 'openMode');
  wireSeg(els.segQuality, 'defaultQuality');
  wireSeg(els.segSub, 'defaultSubtitle');

  els.swIntercept.addEventListener('click', () => updateSetting({ interceptCardClicks: !settings.interceptCardClicks }));
  els.swAutoNext.addEventListener('click', () => updateSetting({ autoNextEpisode: !settings.autoNextEpisode }));
  els.swAdShield.addEventListener('click', () => updateSetting({ adShieldEnabled: !settings.adShieldEnabled }));
  els.btnPing.addEventListener('click', () => pingApi(true));

  // Init
  Store.getSettings().then((s) => {
    settings = s;
    syncSettingsUI();
    renderLibrary();
    pingApi(false);
  });
})();
