(function () {
  'use strict';

  const Store = globalThis.MovieBoxStorage;
  if (!Store) return;

  let currentSettings = Object.assign({}, Store.DEFAULT_SETTINGS);
  let activeModal = null;

  function isContextValid() {
    return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
  }

  function safeGetUrl(p) {
    return isContextValid() ? chrome.runtime.getURL(p) : '';
  }

  function isActive() {
    return currentSettings.extensionEnabled !== false && currentSettings.interceptCardClicks !== false;
  }

  function syncBodyClass() {
    document.documentElement.classList.toggle('mb-ext-active', isActive());
    if (floatingDock) {
      floatingDock.style.display = currentSettings.extensionEnabled === false ? 'none' : 'flex';
    }
  }

  Store.getSettings().then((s) => {
    currentSettings = s;
    syncBodyClass();
    updateFloatingPillState();
    scanCards();
  });

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.mb_settings_v1 && changes.mb_settings_v1.newValue) {
        currentSettings = Object.assign({}, Store.DEFAULT_SETTINGS, changes.mb_settings_v1.newValue);
        syncBodyClass();
        updateFloatingPillState();
      }
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findCardAnchor(target) {
    if (!target || typeof target.closest !== 'function') return null;
    const direct = target.closest('a[href*="/detail/"], a[href*="/movies/"], a[href*="/spa/videoPlayPage/"]');
    if (direct) return direct;
    const wrap = target.closest('.movie-card, .rank-subject-item, [class*="subject-card"], [class*="movie-item"]');
    if (wrap) {
      return wrap.querySelector('a[href*="/detail/"], a[href*="/movies/"], a[href*="/spa/videoPlayPage/"]');
    }
    return null;
  }

  function extractCardMeta(anchor) {
    if (!anchor) return null;
    const href = anchor.getAttribute('href') || anchor.href || '';
    const dp = Store.parseDetailPath(href);
    if (!dp) return null;

    let title = '';
    const heading = anchor.querySelector('h1, h2, h3, h4, .title, .name, [class*="title"], [class*="name"]');
    if (heading && heading.textContent) title = heading.textContent.trim();
    if (!title) {
      const attrTitle = anchor.getAttribute('title') || '';
      title = attrTitle.replace(/^go to\s+/i, '').replace(/\s+detail page$/i, '').trim();
    }
    if (!title) {
      const img = anchor.querySelector('img[alt]');
      if (img && img.alt) title = img.alt.trim();
    }
    return { detailPath: dp, title: title || dp };
  }

  // Locate ONLY the thumbnail/poster <div> inside a movie card (NEVER a <span>/<img> that Vue replaces on hydration!)
  function findThumbnailContainer(anchor) {
    if (!anchor) return null;
    // 1. Most Watched (/ranking-list): div.subject-cover
    const rankCover = anchor.querySelector('div.subject-cover');
    if (rankCover) return rankCover;
    // 2. Home / Movie / TV / Midnight / Animation cards: poster wrapper div with pb-[140%] or overflow-hidden
    const aspectDiv = anchor.querySelector('div[class*="pb-[140"], div[class*="aspect-"], div.overflow-hidden');
    if (aspectDiv) return aspectDiv;
    // 3. First direct child <div> (always the poster box above the title div)
    const firstDiv = anchor.querySelector(':scope > div');
    if (firstDiv) return firstDiv;
    return anchor;
  }

  function launchPlayer(meta, forceMode = null) {
    if (!meta || !meta.detailPath || !isContextValid()) return;
    const mode = forceMode || currentSettings.openMode || 'modal';
    if (mode === 'modal') {
      openCinemaModal(meta);
    } else {
      try {
        chrome.runtime.sendMessage({
          action: 'MB_OPEN_STUDIO',
          detailPath: meta.detailPath,
          title: meta.title || '',
        });
      } catch {}
    }
  }

  function closeCinemaModal() {
    if (activeModal) {
      activeModal.remove();
      activeModal = null;
      document.documentElement.classList.remove('mb-modal-open');
    }
  }

  function openCinemaModal(meta) {
    if (!isContextValid()) return;
    closeCinemaModal();

    const params = new URLSearchParams();
    params.set('dp', meta.detailPath);
    if (meta.title) params.set('title', meta.title);
    params.set('modal', '1');
    const iframeUrl = safeGetUrl(`player/player.html?${params.toString()}`);

    const backdrop = document.createElement('div');
    backdrop.className = 'mb-modal-backdrop';
    backdrop.innerHTML = `
      <div class="mb-modal-frame" role="dialog" aria-modal="true" aria-label="Demo - MovieBox Streaming">
        <div class="mb-modal-bar">
          <div class="mb-modal-left">
            <button type="button" class="mb-modal-back" data-act="close" title="Back to MovieBox (ESC)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="15 18 9 12 15 6"/></svg>
              <span>Back to MovieBox</span>
            </button>
            <div class="mb-modal-brand">
              <img src="${safeGetUrl('icons/icon48.png')}" alt="Demo MovieBox">
              <span class="mb-modal-title">${escapeHtml(meta.title || 'MovieBox Studio')}</span>
            </div>
          </div>
          <div class="mb-modal-actions">
            <button type="button" class="mb-modal-btn" data-act="newtab" title="Open in Full Studio Tab">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              <span>Full Tab</span>
            </button>
            <button type="button" class="mb-modal-btn close" data-act="close" title="Close (ESC)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
        <iframe class="mb-modal-iframe" src="${iframeUrl}" allow="autoplay; fullscreen; picture-in-picture"></iframe>
      </div>
    `;

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeCinemaModal();
    });
    for (const btn of backdrop.querySelectorAll('[data-act="close"]')) {
      btn.addEventListener('click', closeCinemaModal);
    }
    backdrop.querySelector('[data-act="newtab"]').addEventListener('click', () => {
      closeCinemaModal();
      launchPlayer(meta, 'studio');
    });

    document.documentElement.classList.add('mb-modal-open');
    document.body.appendChild(backdrop);
    activeModal = backdrop;
  }

  function triggerHostDownloads(items) {
    if (!Array.isArray(items) || !items.length) return;
    items.forEach((item, idx) => {
      const url = String(item?.url || '').trim();
      if (!/^https:\/\//i.test(url)) return;
      setTimeout(() => {
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;';
        frame.referrerPolicy = 'origin';
        frame.src = url;
        document.body.appendChild(frame);
        setTimeout(() => { try { frame.remove(); } catch {} }, 15000);
      }, idx * 750);
    });
  }

  window.addEventListener('message', (e) => {
    if (!e.data) return;
    if (e.data.type === 'MB_CLOSE_MODAL') closeCinemaModal();
    else if (e.data.type === 'MB_TRIGGER_DOWNLOAD') triggerHostDownloads(e.data.items);
  });

  if (chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.action === 'MB_HOST_TRIGGER_DOWNLOAD') {
        triggerHostDownloads(msg.items);
        sendResponse({ ok: true });
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeModal) closeCinemaModal();
  });

  // Attach clean thumbnail-only "Watch Now" hover overlay to EVERY card on ALL MovieBox pages!
  function enhanceCard(anchor) {
    if (!anchor) return;
    if (anchor.closest('header, nav, footer')) return;
    // Check actual DOM presence of our curtain so Vue hydration / SPA reuse never leaves a card bare!
    if (anchor.querySelector('.mb-thumb-curtain')) return;
    const meta = extractCardMeta(anchor);
    if (!meta) return;

    const rect = anchor.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && (rect.width < 60 || rect.height < 60)) return;

    const thumbBox = findThumbnailContainer(anchor);
    if (!thumbBox) return;

    anchor.dataset.mbEnhanced = '1';
    thumbBox.dataset.mbThumb = '1';
    if (getComputedStyle(thumbBox).position === 'static') thumbBox.style.position = 'relative';

    const curtain = document.createElement('div');
    curtain.className = 'mb-thumb-curtain';
    curtain.innerHTML = `
      <div class="mb-thumb-center">
        <div class="mb-thumb-play">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </div>
        <span class="mb-thumb-label">Watch Now</span>
      </div>
    `;

    curtain.addEventListener('click', (e) => {
      if (!isActive()) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      launchPlayer(meta);
    }, true);

    thumbBox.appendChild(curtain);
  }

  function scanCards() {
    const anchors = document.querySelectorAll(
      'a.movie-card, a.rank-subject-item, a[href*="/detail/"], a[href*="/movies/"], a[href*="/spa/videoPlayPage/"]'
    );
    for (const a of anchors) enhanceCard(a);
  }

  // Block MovieBox's giant black hover-expand preview card (like Frisco King) from EVER popping up when Extension is ON!
  function suppressNativeHoverExpand(e) {
    if (!isActive()) return;
    if (e.target && e.target.closest && e.target.closest('.mb-modal-backdrop, .mb-floating-dock')) return;
    const anchor = findCardAnchor(e.target);
    if (!anchor || anchor.closest('header, nav, footer')) return;
    e.stopPropagation();
    e.stopImmediatePropagation();
  }
  for (const evtName of ['mouseenter', 'mouseover', 'pointerenter', 'pointerover']) {
    window.addEventListener(evtName, suppressNativeHoverExpand, true);
  }

  // Capture-phase click interceptor on every card & link
  window.addEventListener('click', (e) => {
    if (!isActive()) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('.mb-thumb-curtain, .mb-modal-backdrop, .mb-floating-dock')) return;

    const anchor = findCardAnchor(e.target);
    if (anchor && !anchor.closest('header, nav, footer')) {
      const meta = extractCardMeta(anchor);
      if (meta) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        launchPlayer(meta);
      }
    }
  }, true);

  // Middle-click opens in Full Studio Tab
  window.addEventListener('auxclick', (e) => {
    if (!isActive() || e.button !== 1) return;
    const anchor = findCardAnchor(e.target);
    if (!anchor) return;
    const meta = extractCardMeta(anchor);
    if (!meta) return;
    e.preventDefault();
    e.stopPropagation();
    launchPlayer(meta, 'studio');
  }, true);

  // Minimal floating bottom-right ON/OFF pill (auto-reloads page on toggle!)
  let floatingDock = null;

  function ensureFloatingDock() {
    if (!isContextValid()) return;
    if (floatingDock && document.body.contains(floatingDock)) return;
    const dock = document.createElement('div');
    dock.className = 'mb-floating-dock';
    dock.id = 'mb-floating-dock';
    dock.innerHTML = `
      <img class="mb-dock-icon" src="${safeGetUrl('icons/icon48.png')}" alt="Demo MovieBox">
      <div class="mb-dock-text">
        <span class="mb-dock-brand">Demo MovieBox</span>
        <span class="mb-dock-status" id="mb-dock-status">Auto-Play: ON</span>
      </div>
      <button type="button" class="mb-dock-toggle" id="mb-dock-toggle" title="Toggle Demo MovieBox ON/OFF">ON</button>
    `;

    dock.querySelector('#mb-dock-toggle').addEventListener('click', async () => {
      if (!isContextValid()) return location.reload();
      const nextState = !isActive();
      try {
        await Store.saveSettings({ extensionEnabled: nextState, interceptCardClicks: nextState });
        chrome.runtime.sendMessage({ action: 'MB_SYNC_RULES', reloadMovieBoxTabs: false });
      } catch {}
      location.reload();
    });

    document.body.appendChild(dock);
    floatingDock = dock;
    updateFloatingPillState();
  }

  function updateFloatingPillState() {
    syncBodyClass();
    if (!floatingDock) return;
    const statusEl = floatingDock.querySelector('#mb-dock-status');
    const toggleBtn = floatingDock.querySelector('#mb-dock-toggle');
    const on = isActive();
    if (statusEl) statusEl.textContent = on ? 'Auto-Play: ON' : 'Auto-Play: OFF';
    if (toggleBtn) {
      toggleBtn.textContent = on ? 'ON' : 'OFF';
      toggleBtn.classList.toggle('is-off', !on);
    }
  }

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanCards();
      ensureFloatingDock();
      updateFloatingPillState();
    }, 220);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('scroll', scheduleScan, { passive: true });

  if (document.body) {
    scanCards();
    ensureFloatingDock();
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      scanCards();
      ensureFloatingDock();
    });
  }
})();
