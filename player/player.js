(function () {
  'use strict';

  const Store = globalThis.MovieBoxStorage;
  const qs = new URLSearchParams(location.search);
  const initialDp = Store.parseDetailPath(qs.get('dp') || '') || qs.get('dp') || '';
  const initialTitle = qs.get('title') || '';
  const initialSe = parseInt(qs.get('se') || '0', 10) || 0;
  const initialEp = parseInt(qs.get('ep') || '0', 10) || 0;
  const returnTabId = qs.get('fromTab') || '';
  const isModal = qs.get('modal') === '1';

  if (isModal) document.body.classList.add('is-modal');

  const els = {
    backdrop: document.getElementById('ambient-backdrop'),
    btnBack: document.getElementById('btn-back'),
    title: document.getElementById('media-title'),
    badge: document.getElementById('media-badge'),
    subtitle: document.getElementById('media-subtitle'),
    btnPrev: document.getElementById('btn-prev-ep'),
    btnNext: document.getElementById('btn-next-ep'),
    btnBookmark: document.getElementById('btn-bookmark'),
    bookmarkLabel: document.getElementById('bookmark-label'),
    btnLights: document.getElementById('btn-lights-out'),
    lightsVeil: document.getElementById('lights-out-veil'),
    btnReload: document.getElementById('btn-reload'),
    btnOpenDl: document.getElementById('btn-open-dl'),
    btnDockDl: document.getElementById('btn-dock-dl'),
    dlPickerBackdrop: document.getElementById('dl-picker-backdrop'),
    dlPickerMedia: document.getElementById('dl-picker-media'),
    dlPickerQualities: document.getElementById('dl-picker-qualities'),
    dlPickerSubs: document.getElementById('dl-picker-subs'),
    btnDlPickerClose: document.getElementById('btn-dl-picker-close'),
    btnDlPickerEf2: document.getElementById('btn-dl-picker-ef2'),
    btnDlPickerGo: document.getElementById('btn-dl-picker-go'),
    dlPickerGoLabel: document.getElementById('dl-picker-go-label'),
    stage: document.getElementById('player-stage'),
    video: document.getElementById('video-player'),
    centerPlayBtn: document.getElementById('center-play-btn'),
    subLayer: document.getElementById('custom-sub-layer'),
    volHud: document.getElementById('vol-hud'),
    volHudIcon: document.getElementById('vol-hud-icon'),
    volHudFill: document.getElementById('vol-hud-fill'),
    volHudPct: document.getElementById('vol-hud-pct'),
    miniBuffer: document.getElementById('mini-buffer-ring'),
    seekHud: document.getElementById('seek-hud'),
    loader: document.getElementById('player-loader'),
    loaderText: document.getElementById('loader-text'),
    errorBox: document.getElementById('player-error'),
    errTitle: document.getElementById('err-title'),
    errMsg: document.getElementById('err-msg'),
    btnRetry: document.getElementById('btn-retry-stream'),
    resumeBanner: document.getElementById('resume-banner'),
    resumeText: document.getElementById('resume-text'),
    btnResumeYes: document.getElementById('btn-resume-yes'),
    btnResumeNo: document.getElementById('btn-resume-no'),
    seekWrap: document.getElementById('seek-wrap'),
    seekTooltip: document.getElementById('seek-tooltip'),
    seekBuffered: document.getElementById('seek-buffered'),
    seekFilled: document.getElementById('seek-filled'),
    btnPlayToggle: document.getElementById('btn-play-toggle'),
    btnSkipBack: document.getElementById('btn-skip-back'),
    btnSkipFwd: document.getElementById('btn-skip-fwd'),
    btnMute: document.getElementById('btn-mute'),
    volSlider: document.getElementById('vol-slider'),
    volFill: document.getElementById('vol-fill'),
    timeCur: document.getElementById('time-cur'),
    timeDur: document.getElementById('time-dur'),
    btnCcQuick: document.getElementById('btn-cc-quick'),
    btnSettingsMenu: document.getElementById('btn-settings-menu'),
    popSettings: document.getElementById('pop-settings'),
    valCaptions: document.getElementById('val-captions'),
    valCustomize: document.getElementById('val-customize'),
    valSpeed: document.getElementById('val-speed'),
    valQuality: document.getElementById('val-quality'),
    speedList: document.getElementById('speed-list'),
    subMenuList: document.getElementById('sub-menu-list'),
    qualMenuList: document.getElementById('qual-menu-list'),
    btnSubReset: document.getElementById('btn-sub-reset'),
    rngSubPos: document.getElementById('rng-sub-pos'),
    valPosPct: document.getElementById('val-pos-pct'),
    rngSubSize: document.getElementById('rng-sub-size'),
    valSizePct: document.getElementById('val-size-pct'),
    custFont: document.getElementById('cust-font'),
    custColor: document.getElementById('cust-color'),
    rngSubFop: document.getElementById('rng-sub-fop'),
    valFopPct: document.getElementById('val-fop-pct'),
    custBgColor: document.getElementById('cust-bg-color'),
    rngSubBgop: document.getElementById('rng-sub-bgop'),
    valBgopPct: document.getElementById('val-bgop-pct'),
    custEdge: document.getElementById('cust-edge'),
    custDelayVal: document.getElementById('cust-delay-val'),
    btnDelayMinus: document.getElementById('btn-delay-minus'),
    btnDelayZero: document.getElementById('btn-delay-zero'),
    btnDelayPlus: document.getElementById('btn-delay-plus'),
    btnPip: document.getElementById('btn-pip'),
    btnFs: document.getElementById('btn-fs'),
    qualityPills: document.getElementById('quality-pills'),
    activeSubBadge: document.getElementById('active-sub-badge'),
    episodesPanel: document.getElementById('episodes-panel'),
    seasonPills: document.getElementById('season-pills'),
    episodesGrid: document.getElementById('episodes-grid'),
    infoPoster: document.getElementById('info-poster'),
    infoTags: document.getElementById('info-tags'),
    infoDesc: document.getElementById('info-desc'),
    infoCast: document.getElementById('info-cast'),
    mp4Count: document.getElementById('mp4-count'),
    mp4DlList: document.getElementById('mp4-dl-list'),
    subCount: document.getElementById('sub-count'),
    subDlList: document.getElementById('sub-dl-list'),
    toastStack: document.getElementById('toast-stack'),
  };

  let settings = Object.assign({}, Store.DEFAULT_SETTINGS);
  let media = null;
  let curSeason = 0;
  let curEpisode = 0;
  let currentStreams = [];
  let currentSubtitles = [];
  let activeStream = null;
  let failedStreamUrls = new Set();
  let activeSubIndex = -1;
  let lastEnabledSubIndex = 0;
  let pickedStreamIdx = 0;
  let pickedSubIdx = -1;
  let parsedCues = []; // [{ start, end, text }] for 100% custom styled + sync-adjustable subtitle rendering
  const DEFAULT_SUB_STYLE = {
    fontFamily: 'default',
    fontSize: 100,
    color: '#ffffff',
    fontOpacity: 100,
    bgColor: '#060912',
    bgOpacity: 75,
    edgeStyle: 'shadow',
    bottomPct: 10,
    delaySec: 0,
  };
  let subStyle = Object.assign({}, DEFAULT_SUB_STYLE);
  let activeTrackBlobUrl = null;
  let pendingResumeSec = 0;
  let lastSavedSec = 0;
  let hideCtrlTimer = null;
  let bufferShowTimer = null;
  let seekHudTimer = null;
  let volHudTimer = null;
  let seekAccum = 0;
  let isSeeking = false;

  let currentSettingsView = 'main';

  function showSettingsView(viewName = 'main') {
    currentSettingsView = viewName;
    for (const v of els.popSettings.querySelectorAll('.set-view')) {
      v.hidden = v.id !== `view-${viewName}`;
    }
    renderActiveSubtitleCue();
  }

  function closeAllPopovers() {
    els.popSettings.hidden = true;
    els.btnSettingsMenu.classList.remove('open');
    showSettingsView('main');
  }

  function showVolumeHud() {
    const pct = els.video.muted ? 0 : Math.round(els.video.volume * 100);
    els.volHudIcon.textContent = pct === 0 ? '🔇' : pct < 45 ? '🔉' : '🔊';
    els.volHudFill.style.width = `${pct}%`;
    els.volHudPct.textContent = `${pct}%`;
    els.volHud.classList.add('visible');
    clearTimeout(volHudTimer);
    volHudTimer = setTimeout(() => els.volHud.classList.remove('visible'), 850);
  }

  function adjustVolumeBy(delta) {
    const cur = els.video.muted ? 0 : els.video.volume;
    const next = Math.max(0, Math.min(1, Math.round((cur + delta) * 20) / 20));
    els.video.muted = next === 0;
    els.video.volume = next;
    syncVolumeUI();
    showVolumeHud();
  }

  function parseVttCues(vttText) {
    const cues = [];
    const blocks = String(vttText || '').replace(/\r\n/g, '\n').split(/\n{2,}/);
    const toSec = (t) => {
      const m = t.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/);
      if (!m) return NaN;
      return (Number(m[1] || 0) * 3600) + (Number(m[2]) * 60) + Number(m[3]) + (Number(m[4]) / 1000);
    };
    for (const b of blocks) {
      const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
      const timeIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeIdx === -1) continue;
      const [sRaw, eRaw] = lines[timeIdx].split('-->');
      const start = toSec(sRaw);
      const end = toSec((eRaw || '').trim().split(/\s+/)[0]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const text = lines.slice(timeIdx + 1).join('\n').replace(/<[^>]+>/g, '');
      if (text) cues.push({ start, end, text });
    }
    return cues;
  }

  function hexToRgba(hex, pct) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    const a = Math.max(0, Math.min(1, (Number(pct) || 0) / 100));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  function resolveFontStack(key) {
    switch (key) {
      case 'cinema': return '"Trebuchet MS", "Gill Sans", Helvetica, Arial, sans-serif';
      case 'bold': return '"Bahnschrift", "Arial Black", Impact, sans-serif';
      case 'serif': return 'Georgia, "Palatino Linotype", "Times New Roman", serif';
      case 'mono': return '"Cascadia Code", Consolas, "Courier New", monospace';
      case 'casual': return '"Segoe Print", "Comic Sans MS", cursive, sans-serif';
      default: return '"Segoe UI", Inter, Roboto, "Khmer OS Siemreap", "Noto Sans Khmer", sans-serif';
    }
  }

  function resolveEdgeShadow(edge) {
    switch (edge) {
      case 'none': return 'none';
      case 'raised': return '0 -1px 0 rgba(255,255,255,0.45), 0 2px 3px rgba(0,0,0,0.95)';
      case 'depressed': return '0 1px 0 rgba(255,255,255,0.4), 0 -2px 3px rgba(0,0,0,0.95)';
      case 'outline': return '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 0 4px #000';
      default: return '0 2px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95)';
    }
  }

  function applyCueStyleToEl(el, scale = 1) {
    const pxSize = Math.round(21 * ((Number(subStyle.fontSize) || 100) / 100) * scale);
    el.style.fontFamily = resolveFontStack(subStyle.fontFamily);
    el.style.fontSize = `${pxSize}px`;
    el.style.color = hexToRgba(subStyle.color || '#ffffff', subStyle.fontOpacity ?? 100);
    el.style.background = Number(subStyle.bgOpacity) > 0 ? hexToRgba(subStyle.bgColor || '#060912', subStyle.bgOpacity) : 'transparent';
    el.style.textShadow = resolveEdgeShadow(subStyle.edgeStyle);
  }

  function renderActiveSubtitleCue() {
    const isCustomizing = !els.popSettings.hidden && currentSettingsView === 'customize';
    let text = '';
    if (activeSubIndex >= 0 && parsedCues.length) {
      const t = (els.video.currentTime || 0) - (Number(subStyle.delaySec) || 0);
      const active = parsedCues.filter((c) => t >= c.start && t <= c.end);
      if (active.length) text = active.map((c) => c.text).join('\n');
    }
    // Live on-video preview when user is adjusting Customize Subtitles during a quiet moment!
    if (!text && isCustomizing) {
      text = 'The quick brown fox jumps over the lazy dog.';
    }
    if (!text) {
      els.subLayer.innerHTML = '';
      return;
    }
    const box = document.createElement('div');
    box.className = 'sub-cue-box';
    applyCueStyleToEl(box, 1);
    box.textContent = text;
    els.subLayer.innerHTML = '';
    els.subLayer.appendChild(box);
  }

  function syncSubStyleUI() {
    const posPct = Math.max(2, Math.min(85, Number(subStyle.bottomPct ?? 10)));
    els.subLayer.style.bottom = `${posPct}%`;
    els.rngSubPos.value = String(posPct);
    els.valPosPct.textContent = `${posPct}%`;

    const sz = Math.max(50, Math.min(250, Number(subStyle.fontSize || 100)));
    els.rngSubSize.value = String(sz);
    els.valSizePct.textContent = `${sz}%`;

    const fop = Math.max(25, Math.min(100, Number(subStyle.fontOpacity ?? 100)));
    els.rngSubFop.value = String(fop);
    els.valFopPct.textContent = `${fop}%`;

    const bgop = Math.max(0, Math.min(100, Number(subStyle.bgOpacity ?? 75)));
    els.rngSubBgop.value = String(bgop);
    els.valBgopPct.textContent = `${bgop}%`;

    for (const b of els.custFont.querySelectorAll('.c-pill')) b.classList.toggle('active', b.dataset.v === (subStyle.fontFamily || 'default'));
    for (const b of els.custColor.querySelectorAll('.swatch')) b.classList.toggle('active', b.dataset.v.toLowerCase() === String(subStyle.color).toLowerCase());
    for (const b of els.custBgColor.querySelectorAll('.swatch')) b.classList.toggle('active', b.dataset.v.toLowerCase() === String(subStyle.bgColor || '#060912').toLowerCase());
    for (const b of els.custEdge.querySelectorAll('.c-pill')) b.classList.toggle('active', b.dataset.v === (subStyle.edgeStyle || 'shadow'));

    const d = Number(subStyle.delaySec || 0);
    els.custDelayVal.textContent = `${d > 0 ? '+' : ''}${d.toFixed(1)}s`;
    els.valCustomize.textContent = `${sz}%`;
    renderActiveSubtitleCue();
  }

  async function updateSubStyle(patch) {
    subStyle = Object.assign({}, subStyle, patch);
    syncSubStyleUI();
    settings = await Store.saveSettings({ subStyle });
  }

  function showMiniBufferDelayed() {
    clearTimeout(bufferShowTimer);
    if (!els.loader.hidden) return;
    // Wait 400ms before showing subtle spinner — fast seeks (<400ms) have ZERO flicker!
    bufferShowTimer = setTimeout(() => {
      if (els.loader.hidden && els.video.readyState < 3 && !els.video.paused) {
        els.miniBuffer.classList.add('visible');
      }
    }, 400);
  }

  function hideMiniBuffer() {
    clearTimeout(bufferShowTimer);
    els.miniBuffer.classList.remove('visible');
  }

  function smoothSeekBy(deltaSec) {
    const dur = els.video.duration || 0;
    const base = els.video.currentTime || 0;
    const target = dur > 0 ? Math.max(0, Math.min(dur, base + deltaSec)) : Math.max(0, base + deltaSec);
    els.video.currentTime = target;
    // Optimistically update progress bar & clock immediately for zero jitter
    els.timeCur.textContent = formatTime(target);
    if (dur > 0) els.seekFilled.style.width = `${Math.min(100, (target / dur) * 100)}%`;

    // Accumulate rapid presses (e.g. +10s -> +20s -> +30s)
    seekAccum = (Math.sign(seekAccum) === Math.sign(deltaSec)) ? seekAccum + deltaSec : deltaSec;
    els.seekHud.textContent = `${seekAccum > 0 ? '+' : ''}${seekAccum}s`;
    els.seekHud.classList.add('visible');
    clearTimeout(seekHudTimer);
    seekHudTimer = setTimeout(() => {
      els.seekHud.classList.remove('visible');
      seekAccum = 0;
    }, 650);
  }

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
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    els.toastStack.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function setLoader(visible, text = 'Loading stream...') {
    els.loader.hidden = !visible;
    if (text) els.loaderText.textContent = text;
  }

  function setError(visible, title = 'Stream Unavailable', msg = '') {
    els.errorBox.hidden = !visible;
    if (visible) {
      els.errTitle.textContent = title;
      els.errMsg.textContent = msg;
    }
  }

  function showControlsTemporarily() {
    els.stage.classList.add('controls-visible');
    clearTimeout(hideCtrlTimer);
    if (!els.video.paused) {
      hideCtrlTimer = setTimeout(() => {
        if (!els.popSettings.hidden) return;
        els.stage.classList.remove('controls-visible');
      }, 2600);
    }
  }

  function syncPlayState() {
    const paused = els.video.paused;
    els.stage.classList.toggle('is-paused', paused);
    els.stage.classList.toggle('is-playing', !paused);
    if (paused) els.stage.classList.add('controls-visible');
    else showControlsTemporarily();
  }

  function syncVolumeUI() {
    const muted = els.video.muted || els.video.volume === 0;
    els.stage.classList.toggle('is-muted', muted);
    els.volFill.style.width = `${muted ? 0 : Math.round(els.video.volume * 100)}%`;
  }

  function renderSpeedMenu() {
    const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    els.speedList.innerHTML = '';
    for (const sp of speeds) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pop-item${els.video.playbackRate === sp ? ' active' : ''}`;
      b.textContent = sp === 1 ? 'Normal (1x)' : `${sp}x`;
      b.addEventListener('click', () => {
        els.video.playbackRate = sp;
        els.valSpeed.textContent = sp === 1 ? 'Normal' : `${sp}x`;
        renderSpeedMenu();
        showSettingsView('main');
        showToast(`Speed: ${sp === 1 ? 'Normal' : `${sp}x`}`);
      });
      els.speedList.appendChild(b);
    }
  }

  function buildCleanFileBase() {
    const title = media?.title || initialTitle || 'MovieBox';
    const epTag = media?.isSeries
      ? ` - S${String(curSeason || 1).padStart(2, '0')}E${String(curEpisode || 1).padStart(2, '0')}`
      : '';
    return `${title}${epTag}`;
  }

  function renderOverview() {
    if (!media) return;
    document.title = `${media.title} · Demo - MovieBox Streaming`;
    els.title.textContent = media.title;
    els.badge.textContent = media.isSeries
      ? `S${String(curSeason).padStart(2, '0')} · E${String(curEpisode).padStart(2, '0')}`
      : (media.year || 'Movie');

    const metaBits = [
      media.isSeries ? 'TV Series' : 'Movie',
      media.year,
      media.rating ? `★ ${media.rating}` : '',
      media.country,
    ].filter(Boolean);
    els.subtitle.textContent = metaBits.join('  ·  ');

    if (media.backdrop || media.cover) {
      els.backdrop.style.backgroundImage = `url("${media.backdrop || media.cover}")`;
    }
    if (media.cover) {
      els.infoPoster.src = media.cover;
      els.infoPoster.hidden = false;
    } else {
      els.infoPoster.hidden = true;
    }

    els.infoTags.innerHTML = '';
    for (const g of media.genres || []) {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.textContent = g;
      els.infoTags.appendChild(chip);
    }
    els.infoDesc.textContent = media.description || 'No description available.';

    els.infoCast.innerHTML = '';
    for (const st of media.stars || []) {
      const chip = document.createElement('span');
      chip.className = 'cast-chip';
      chip.textContent = st.character ? `${st.name} (${st.character})` : st.name;
      els.infoCast.appendChild(chip);
    }
  }

  function renderEpisodes() {
    if (!media || !media.isSeries || !media.seasons.length) {
      els.episodesPanel.hidden = true;
      els.btnPrev.hidden = true;
      els.btnNext.hidden = true;
      return;
    }

    els.episodesPanel.hidden = false;
    els.btnPrev.hidden = false;
    els.btnNext.hidden = false;

    els.seasonPills.innerHTML = '';
    for (const s of media.seasons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `se-pill${s.season === curSeason ? ' active' : ''}`;
      b.textContent = `Season ${s.season}`;
      b.addEventListener('click', () => {
        if (curSeason === s.season) return;
        curSeason = s.season;
        curEpisode = 1;
        renderEpisodes();
        loadCurrentEpisode(true);
      });
      els.seasonPills.appendChild(b);
    }

    const activeSeasonObj = media.seasons.find((s) => s.season === curSeason) || media.seasons[0];
    const epCount = activeSeasonObj ? activeSeasonObj.episodeCount : 1;

    els.episodesGrid.innerHTML = '';
    for (let ep = 1; ep <= epCount; ep++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `ep-btn${ep === curEpisode ? ' active' : ''}`;
      b.textContent = `EP ${ep}`;
      b.addEventListener('click', () => {
        if (curEpisode === ep) return;
        curEpisode = ep;
        renderEpisodes();
        loadCurrentEpisode(true);
      });
      els.episodesGrid.appendChild(b);
    }

    els.btnPrev.disabled = curEpisode <= 1;
    els.btnNext.disabled = curEpisode >= epCount;
  }

  function renderQualityAndDownloads() {
    els.qualityPills.innerHTML = '';
    els.qualMenuList.innerHTML = '';
    els.mp4DlList.innerHTML = '';
    els.mp4Count.textContent = String(currentStreams.length);
    els.valQuality.textContent = activeStream ? activeStream.label : 'HD';

    if (!currentStreams.length) {
      els.mp4DlList.innerHTML = '<div class="empty-hint">No MP4 streams available.</div>';
      return;
    }

    for (const st of currentStreams) {
      const isAct = activeStream && activeStream.url === st.url;

      // Pill below player
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `q-pill${isAct ? ' active' : ''}`;
      pill.innerHTML = `<span>${st.label}</span>${st.sizeLabel ? `<small>${st.sizeLabel}</small>` : ''}`;
      pill.addEventListener('click', () => switchQuality(st));
      els.qualityPills.appendChild(pill);

      // Inside video quality popover
      const popItem = document.createElement('button');
      popItem.type = 'button';
      popItem.className = `pop-item${isAct ? ' active' : ''}`;
      popItem.innerHTML = `<span>${st.label}</span><small>${st.sizeLabel || st.codec}</small>`;
      popItem.addEventListener('click', () => {
        switchQuality(st);
        closeAllPopovers();
      });
      els.qualMenuList.appendChild(popItem);

      // Direct Download drawer item
      const item = document.createElement('div');
      item.className = 'dl-item';
      item.innerHTML = `
        <div class="dl-meta">
          <div class="dl-name">MP4 · ${st.label}</div>
          <div class="dl-sub">${[st.sizeLabel, st.codec].filter(Boolean).join(' · ') || 'Direct Stream'}</div>
        </div>
        <div class="dl-actions">
          <button type="button" class="dl-btn secondary" data-copy="1">Copy</button>
          <button type="button" class="dl-btn" data-dl="1">Download</button>
        </div>
      `;
      item.querySelector('[data-copy="1"]').addEventListener('click', () => {
        navigator.clipboard.writeText(st.url).then(() => showToast(`Copied ${st.label} MP4 URL`));
      });
      item.querySelector('[data-dl="1"]').addEventListener('click', async () => {
        const fname = `${buildCleanFileBase()} [${st.label}].mp4`;
        try {
          await dispatchExternalDownloads([{ url: st.url, filename: fname }]);
          showToast(`Sent ${fname} to Download Manager`);
        } catch (err) {
          showToast(`Download failed: ${err.message}`);
        }
      });
      els.mp4DlList.appendChild(item);
    }
  }

  function renderSubtitles() {
    els.subMenuList.innerHTML = '';
    els.subDlList.innerHTML = '';
    els.subCount.textContent = String(currentSubtitles.length);

    // Off option inside custom popover
    const offBtn = document.createElement('button');
    offBtn.type = 'button';
    offBtn.className = `pop-item${activeSubIndex === -1 ? ' active' : ''}`;
    offBtn.textContent = 'Off';
    offBtn.addEventListener('click', () => {
      applySubtitleIndex(-1);
      closeAllPopovers();
    });
    els.subMenuList.appendChild(offBtn);

    if (!currentSubtitles.length) {
      els.subDlList.innerHTML = '<div class="empty-hint">No subtitle tracks on MovieBox for this title.</div>';
      els.valCaptions.textContent = 'None';
      els.activeSubBadge.textContent = 'None';
      els.btnCcQuick.classList.remove('active');
      return;
    }

    currentSubtitles.forEach((sub, idx) => {
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className = `pop-item${activeSubIndex === idx ? ' active' : ''}`;
      mBtn.innerHTML = `<span>${sub.label}</span><small>${sub.lang.toUpperCase()}</small>`;
      mBtn.addEventListener('click', () => {
        applySubtitleIndex(idx);
        closeAllPopovers();
      });
      els.subMenuList.appendChild(mBtn);

      const item = document.createElement('div');
      item.className = 'dl-item';
      item.innerHTML = `
        <div class="dl-meta">
          <div class="dl-name">${sub.label}</div>
          <div class="dl-sub">${sub.lang.toUpperCase()} · .SRT</div>
        </div>
        <div class="dl-actions">
          <button type="button" class="dl-btn secondary">Save .SRT</button>
        </div>
      `;
      item.querySelector('button').addEventListener('click', async () => {
        const qualSuffix = activeStream ? ` [${activeStream.label}]` : '';
        const fname = `${buildCleanFileBase()}${qualSuffix}.${sub.lang}.srt`;
        try {
          await sendBg({ action: 'MB_DOWNLOAD_SUBTITLE', url: sub.url, filename: fname });
          showToast(`Saved ${fname}`);
        } catch (err) {
          showToast(`Subtitle save failed: ${err.message}`);
        }
      });
      els.subDlList.appendChild(item);
    });
  }

  async function applySubtitleIndex(idxNum) {
    activeSubIndex = idxNum;
    parsedCues = [];
    els.subLayer.innerHTML = '';
    for (const tr of els.video.querySelectorAll('track')) tr.remove();
    if (activeTrackBlobUrl) {
      URL.revokeObjectURL(activeTrackBlobUrl);
      activeTrackBlobUrl = null;
    }
    if (idxNum < 0 || !currentSubtitles[idxNum]) {
      els.valCaptions.textContent = 'Off';
      els.activeSubBadge.textContent = 'Off';
      els.btnCcQuick.classList.remove('active');
      renderSubtitles();
      return;
    }
    lastEnabledSubIndex = idxNum;
    const sub = currentSubtitles[idxNum];
    els.valCaptions.textContent = sub.label;
    els.activeSubBadge.textContent = `${sub.label} (${sub.lang.toUpperCase()})`;
    els.btnCcQuick.classList.add('active');
    renderSubtitles();
    try {
      const { vtt } = await sendBg({ action: 'MB_FETCH_SUBTITLE', url: sub.url });
      parsedCues = parseVttCues(vtt);
      renderActiveSubtitleCue();
    } catch (err) {
      showToast(`Subtitle load failed: ${err.message}`);
    }
  }

  function pickPreferredStream(streams) {
    const prefNum = parseInt(String(settings.defaultQuality || '1080').replace(/p$/i, ''), 10) || 1080;
    const under = streams.filter((s) => s.resolution <= prefNum);
    return under[0] || streams[streams.length - 1] || streams[0];
  }

  function switchQuality(streamObj) {
    if (!streamObj || (activeStream && activeStream.url === streamObj.url)) return;
    const wasPlaying = !els.video.paused;
    const curTime = els.video.currentTime || 0;
    activeStream = streamObj;
    renderQualityAndDownloads();
    setLoader(true, `Switching to ${streamObj.label}...`);
    els.video.src = streamObj.url;
    els.video.load();
    const onMeta = () => {
      els.video.removeEventListener('loadedmetadata', onMeta);
      if (curTime > 1 && Number.isFinite(els.video.duration) && curTime < els.video.duration - 2) {
        els.video.currentTime = curTime;
      }
      setLoader(false);
      if (wasPlaying) els.video.play().catch(() => {});
      showToast(`Switched to ${streamObj.label}`);
    };
    els.video.addEventListener('loadedmetadata', onMeta);
  }

  async function loadCurrentEpisode(forcePlay = false) {
    if (!media) return;
    setError(false);
    setLoader(true, `Loading ${media.isSeries ? `S${curSeason}E${curEpisode}` : media.title}...`);
    els.resumeBanner.hidden = true;
    renderOverview();

    const nextQs = new URLSearchParams(location.search);
    nextQs.set('dp', media.detailPath);
    if (media.isSeries) {
      nextQs.set('se', String(curSeason));
      nextQs.set('ep', String(curEpisode));
    }
    history.replaceState(null, '', `${location.pathname}?${nextQs.toString()}`);

    try {
      const { streams, subtitles } = await sendBg({
        action: 'MB_GET_PLAY',
        subjectId: media.subjectId,
        detailPath: media.detailPath,
        season: media.isSeries ? curSeason : 0,
        episode: media.isSeries ? curEpisode : 0,
      });

      currentStreams = streams || [];
      currentSubtitles = subtitles || [];
      failedStreamUrls = new Set();
      activeStream = pickPreferredStream(currentStreams);
      activeSubIndex = -1;

      renderQualityAndDownloads();
      renderSubtitles();

      const prefSub = settings.defaultSubtitle || 'km';
      if (prefSub !== 'off' && currentSubtitles.length) {
        const hitIdx = currentSubtitles.findIndex((s) => s.lang === prefSub);
        const fallbackEn = prefSub !== 'en' ? currentSubtitles.findIndex((s) => s.lang === 'en') : -1;
        const chosenIdx = hitIdx !== -1 ? hitIdx : fallbackEn;
        if (chosenIdx !== -1) applySubtitleIndex(chosenIdx);
      }

      Store.pushHistory({
        detailPath: media.detailPath,
        subjectId: media.subjectId,
        title: media.title,
        cover: media.cover,
        isSeries: media.isSeries,
        season: media.isSeries ? curSeason : 0,
        episode: media.isSeries ? curEpisode : 0,
        year: media.year,
        rating: media.rating,
      });

      const prog = await Store.getProgress(media.detailPath, media.isSeries ? curSeason : 0, media.isSeries ? curEpisode : 0);
      pendingResumeSec = prog && prog.time > 15 && (!prog.duration || prog.time < prog.duration - 30) ? prog.time : 0;

      els.video.src = activeStream.url;
      els.video.load();
      if (forcePlay) els.video.play().catch(() => {});
    } catch (err) {
      setLoader(false);
      setError(true, 'Could Not Load Stream', err.message);
    }
  }

  async function syncBookmarkBtn() {
    if (!media) return;
    const saved = await Store.isBookmarked(media.detailPath);
    els.btnBookmark.classList.toggle('active', saved);
    els.bookmarkLabel.textContent = saved ? 'Saved' : 'Save';
  }

  function stepEpisode(delta) {
    if (!media || !media.isSeries) return;
    const seObj = media.seasons.find((s) => s.season === curSeason) || media.seasons[0];
    if (!seObj) return;
    const nextEp = curEpisode + delta;
    if (nextEp >= 1 && nextEp <= seObj.episodeCount) {
      curEpisode = nextEp;
      renderEpisodes();
      loadCurrentEpisode(true);
    }
  }

  function togglePlay() {
    if (els.video.paused) els.video.play().catch(() => {});
    else els.video.pause();
  }

  // Video & Custom Controls Wiring
  els.video.addEventListener('click', () => {
    closeAllPopovers();
    togglePlay();
  });
  els.video.addEventListener('dblclick', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else els.stage.requestFullscreen().catch(() => {});
  });
  els.centerPlayBtn.addEventListener('click', togglePlay);
  els.btnPlayToggle.addEventListener('click', togglePlay);
  els.btnSkipBack.addEventListener('click', () => smoothSeekBy(-10));
  els.btnSkipFwd.addEventListener('click', () => smoothSeekBy(10));
  els.btnMute.addEventListener('click', () => { els.video.muted = !els.video.muted; syncVolumeUI(); });

  const setVolFromEvent = (e) => {
    const r = els.volSlider.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    els.video.muted = pct === 0;
    els.video.volume = pct;
    syncVolumeUI();
  };
  let draggingVol = false;
  els.volSlider.addEventListener('mousedown', (e) => { draggingVol = true; setVolFromEvent(e); });
  window.addEventListener('mousemove', (e) => { if (draggingVol) setVolFromEvent(e); });
  window.addEventListener('mouseup', () => { draggingVol = false; isSeeking = false; });

  const seekFromEvent = (e) => {
    const r = els.seekWrap.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (Number.isFinite(els.video.duration) && els.video.duration > 0) {
      els.video.currentTime = pct * els.video.duration;
      els.seekFilled.style.width = `${pct * 100}%`;
    }
  };
  els.seekWrap.addEventListener('mousedown', (e) => { isSeeking = true; seekFromEvent(e); });
  els.seekWrap.addEventListener('mousemove', (e) => {
    const r = els.seekWrap.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    els.seekTooltip.style.left = `${pct * 100}%`;
    els.seekTooltip.textContent = formatTime((els.video.duration || 0) * pct);
    if (isSeeking) seekFromEvent(e);
  });

  els.stage.addEventListener('mousemove', showControlsTemporarily);
  els.stage.addEventListener('mouseleave', () => {
    if (!els.video.paused && els.popSettings.hidden) {
      els.stage.classList.remove('controls-visible');
    }
  });

  // Mouse Wheel Scroll on Video Stage -> Smooth Volume Up / Down!
  els.stage.addEventListener('wheel', (e) => {
    if (e.target && e.target.closest && e.target.closest('.ctrl-popover')) return;
    e.preventDefault();
    adjustVolumeBy(e.deltaY < 0 ? 0.05 : -0.05);
  }, { passive: false });

  // Quick CC Toggle
  els.btnCcQuick.addEventListener('click', () => {
    if (!currentSubtitles.length) return showToast('No subtitles available for this title');
    if (activeSubIndex >= 0) {
      applySubtitleIndex(-1);
      showToast('Subtitles Off');
    } else {
      applySubtitleIndex(lastEnabledSubIndex < currentSubtitles.length ? lastEnabledSubIndex : 0);
    }
  });

  // Unified Pro Settings Gear Popover
  els.btnSettingsMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = els.popSettings.hidden;
    if (opening) {
      showSettingsView('main');
      els.popSettings.hidden = false;
      els.btnSettingsMenu.classList.add('open');
    } else {
      closeAllPopovers();
    }
  });
  for (const navBtn of els.popSettings.querySelectorAll('[data-goto]')) {
    navBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showSettingsView(navBtn.dataset.goto);
    });
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pop-anchor')) closeAllPopovers();
  });

  // Full YouTube-Style Subtitle Customizer Wiring (Live Sliders + Swatches + Edge Styles)
  els.rngSubPos.addEventListener('input', () => updateSubStyle({ bottomPct: Number(els.rngSubPos.value) }));
  els.rngSubSize.addEventListener('input', () => updateSubStyle({ fontSize: Number(els.rngSubSize.value) }));
  els.rngSubFop.addEventListener('input', () => updateSubStyle({ fontOpacity: Number(els.rngSubFop.value) }));
  els.rngSubBgop.addEventListener('input', () => updateSubStyle({ bgOpacity: Number(els.rngSubBgop.value) }));
  for (const b of els.custFont.querySelectorAll('.c-pill')) {
    b.addEventListener('click', () => updateSubStyle({ fontFamily: b.dataset.v }));
  }
  for (const b of els.custColor.querySelectorAll('.swatch')) {
    b.addEventListener('click', () => updateSubStyle({ color: b.dataset.v }));
  }
  for (const b of els.custBgColor.querySelectorAll('.swatch')) {
    b.addEventListener('click', () => updateSubStyle({ bgColor: b.dataset.v }));
  }
  for (const b of els.custEdge.querySelectorAll('.c-pill')) {
    b.addEventListener('click', () => updateSubStyle({ edgeStyle: b.dataset.v }));
  }
  els.btnDelayMinus.addEventListener('click', () => updateSubStyle({ delaySec: Number(((subStyle.delaySec || 0) - 0.5).toFixed(1)) }));
  els.btnDelayZero.addEventListener('click', () => updateSubStyle({ delaySec: 0 }));
  els.btnDelayPlus.addEventListener('click', () => updateSubStyle({ delaySec: Number(((subStyle.delaySec || 0) + 0.5).toFixed(1)) }));
  els.btnSubReset.addEventListener('click', () => updateSubStyle(Object.assign({}, DEFAULT_SUB_STYLE)));

  els.btnPip.addEventListener('click', () => {
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
    else if (els.video.requestPictureInPicture) els.video.requestPictureInPicture().catch(() => {});
  });
  els.btnFs.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else els.stage.requestFullscreen().catch(() => {});
  });

  els.video.addEventListener('play', syncPlayState);
  els.video.addEventListener('pause', syncPlayState);
  els.video.addEventListener('volumechange', syncVolumeUI);

  els.video.addEventListener('loadedmetadata', () => {
    els.timeDur.textContent = formatTime(els.video.duration);
  });
  els.video.addEventListener('loadeddata', () => {
    setLoader(false);
    hideMiniBuffer();
    syncPlayState();
    if (pendingResumeSec > 15) {
      els.resumeText.textContent = `Resume from ${formatTime(pendingResumeSec)}?`;
      els.resumeBanner.hidden = false;
    }
  });
  els.video.addEventListener('waiting', showMiniBufferDelayed);
  els.video.addEventListener('canplay', hideMiniBuffer);
  els.video.addEventListener('seeked', hideMiniBuffer);
  els.video.addEventListener('playing', () => { setLoader(false); hideMiniBuffer(); syncPlayState(); });
  els.video.addEventListener('error', () => {
    if (activeStream && activeStream.url) failedStreamUrls.add(activeStream.url);
    const nextWorking = currentStreams.find((s) => s && s.url && !failedStreamUrls.has(s.url));
    if (nextWorking) {
      activeStream = nextWorking;
      renderQualityAndDownloads();
      setLoader(true, `Switching to working source (${nextWorking.label})...`);
      els.video.src = nextWorking.url;
      els.video.load();
      els.video.play().catch(() => {});
      return;
    }
    setLoader(false);
    setError(true, 'Not Available', 'No playable video stream is available for this title on MovieBox right now.');
  });
  els.video.addEventListener('progress', () => {
    if (els.video.buffered.length && els.video.duration > 0) {
      const end = els.video.buffered.end(els.video.buffered.length - 1);
      els.seekBuffered.style.width = `${Math.min(100, (end / els.video.duration) * 100)}%`;
    }
  });
  els.video.addEventListener('timeupdate', () => {
    const cur = els.video.currentTime || 0;
    const dur = els.video.duration || 0;
    els.timeCur.textContent = formatTime(cur);
    if (dur > 0 && !isSeeking) {
      els.seekFilled.style.width = `${Math.min(100, (cur / dur) * 100)}%`;
    }
    renderActiveSubtitleCue();
    if (!media) return;
    const sec = Math.floor(cur);
    if (sec >= 10 && Math.abs(sec - lastSavedSec) >= 10) {
      lastSavedSec = sec;
      Store.saveProgress(media.detailPath, media.isSeries ? curSeason : 0, media.isSeries ? curEpisode : 0, sec, dur);
    }
  });
  els.video.addEventListener('ended', () => {
    syncPlayState();
    if (settings.autoNextEpisode && media && media.isSeries) {
      const seObj = media.seasons.find((s) => s.season === curSeason);
      if (seObj && curEpisode < seObj.episodeCount) {
        showToast(`Playing next episode (EP ${curEpisode + 1})...`);
        stepEpisode(1);
      }
    }
  });

  // Back button: closes modal if in modal, or returns to MovieBox tab if in full studio tab!
  els.btnBack.addEventListener('click', () => {
    if (isModal) {
      window.parent.postMessage({ type: 'MB_CLOSE_MODAL' }, '*');
    } else {
      sendBg({ action: 'MB_GO_BACK', returnTabId }).catch(() => {
        window.location.href = settings.primaryHost || 'https://movieboxwatch.com/';
      });
    }
  });

  els.btnResumeYes.addEventListener('click', () => {
    if (pendingResumeSec > 0) els.video.currentTime = pendingResumeSec;
    pendingResumeSec = 0;
    els.resumeBanner.hidden = true;
    els.video.play().catch(() => {});
  });
  els.btnResumeNo.addEventListener('click', () => {
    pendingResumeSec = 0;
    els.resumeBanner.hidden = true;
  });

  els.btnPrev.addEventListener('click', () => stepEpisode(-1));
  els.btnNext.addEventListener('click', () => stepEpisode(1));
  els.btnRetry.addEventListener('click', () => loadCurrentEpisode(true));
  els.btnReload.addEventListener('click', () => loadCurrentEpisode(true));

  els.btnBookmark.addEventListener('click', async () => {
    if (!media) return;
    const res = await Store.toggleBookmark({
      detailPath: media.detailPath,
      subjectId: media.subjectId,
      title: media.title,
      cover: media.cover,
      isSeries: media.isSeries,
      year: media.year,
      rating: media.rating,
    });
    await syncBookmarkBtn();
    showToast(res.saved ? 'Added to Watchlist' : 'Removed from Watchlist');
  });

  function triggerLocalIframes(items) {
    items.forEach((item, idx) => {
      setTimeout(() => {
        const dlFrame = document.createElement('iframe');
        dlFrame.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;';
        dlFrame.src = item.url;
        document.body.appendChild(dlFrame);
        setTimeout(() => { try { dlFrame.remove(); } catch {} }, 15000);
      }, idx * 750);
    });
  }

  async function dispatchExternalDownloads(items) {
    const cleanItems = (items || []).filter((it) => it && it.url);
    if (!cleanItems.length) throw new Error('No stream available to download.');

    if (isModal) {
      for (const it of cleanItems) {
        await sendBg({ action: 'MB_PREPARE_DOWNLOAD', url: it.url, filename: it.filename });
      }
      // Dispatch via parent movieboxwatch.com window so IDM / MDM captures the real Referer!
      window.parent.postMessage({ type: 'MB_TRIGGER_DOWNLOAD', items: cleanItems }, '*');
      return { mode: 'modal-host' };
    }

    const res = await sendBg({
      action: 'MB_DISPATCH_DOWNLOAD',
      items: cleanItems,
      returnTabId,
    });
    if (!res?.dispatchedByHost) {
      triggerLocalIframes(res?.items || cleanItems);
    }
    return { mode: res?.dispatchedByHost ? 'host-tab' : 'local-frame' };
  }

  function updateDlPickerActionLabel() {
    const st = currentStreams[pickedStreamIdx];
    const sub = pickedSubIdx >= 0 ? currentSubtitles[pickedSubIdx] : null;
    if (!st) {
      els.dlPickerGoLabel.textContent = 'No Stream Ready';
      els.btnDlPickerGo.disabled = true;
      return;
    }
    els.btnDlPickerGo.disabled = false;
    const subPart = sub ? ` + ${sub.lang.toUpperCase()} Sub` : '';
    els.dlPickerGoLabel.textContent = `Download ${st.label}${subPart}`;
  }

  function renderDlPicker() {
    const baseName = buildCleanFileBase();
    els.dlPickerMedia.textContent = baseName;

    els.dlPickerQualities.innerHTML = '';
    if (!currentStreams.length) {
      els.dlPickerQualities.innerHTML = '<div class="empty-hint">No streams loaded yet.</div>';
    } else {
      currentStreams.forEach((st, idx) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `dl-opt-card${idx === pickedStreamIdx ? ' active' : ''}`;
        card.innerHTML = `
          <span class="dl-opt-main">${st.label}</span>
          <span class="dl-opt-meta">${[st.sizeLabel, st.codec].filter(Boolean).join(' · ') || 'MP4'}</span>
        `;
        card.addEventListener('click', () => {
          pickedStreamIdx = idx;
          renderDlPicker();
        });
        els.dlPickerQualities.appendChild(card);
      });
    }

    els.dlPickerSubs.innerHTML = '';
    const offPill = document.createElement('button');
    offPill.type = 'button';
    offPill.className = `dl-sub-pill${pickedSubIdx === -1 ? ' active' : ''}`;
    offPill.textContent = 'No Subtitle';
    offPill.addEventListener('click', () => {
      pickedSubIdx = -1;
      renderDlPicker();
    });
    els.dlPickerSubs.appendChild(offPill);

    currentSubtitles.forEach((sub, idx) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `dl-sub-pill${idx === pickedSubIdx ? ' active' : ''}`;
      pill.textContent = `${sub.label} (${sub.lang.toUpperCase()})`;
      pill.addEventListener('click', () => {
        pickedSubIdx = idx;
        renderDlPicker();
      });
      els.dlPickerSubs.appendChild(pill);
    });

    updateDlPickerActionLabel();
  }

  function openDlPicker() {
    if (!currentStreams.length) {
      showToast('Waiting for streams to load...');
      return;
    }
    const activeIdx = activeStream ? currentStreams.findIndex((s) => s.url === activeStream.url) : 0;
    pickedStreamIdx = activeIdx >= 0 ? activeIdx : 0;
    if (activeSubIndex >= 0 && currentSubtitles[activeSubIndex]) {
      pickedSubIdx = activeSubIndex;
    } else if (currentSubtitles.length) {
      const kmIdx = currentSubtitles.findIndex((s) => s.lang === 'km');
      const enIdx = currentSubtitles.findIndex((s) => s.lang === 'en');
      pickedSubIdx = kmIdx !== -1 ? kmIdx : (enIdx !== -1 ? enIdx : 0);
    } else {
      pickedSubIdx = -1;
    }
    renderDlPicker();
    els.dlPickerBackdrop.hidden = false;
  }

  function closeDlPicker() {
    els.dlPickerBackdrop.hidden = true;
  }

  els.btnLights.addEventListener('click', () => document.body.classList.toggle('lights-out'));
  els.lightsVeil.addEventListener('click', () => document.body.classList.remove('lights-out'));
  els.btnOpenDl.addEventListener('click', openDlPicker);
  if (els.btnDockDl) els.btnDockDl.addEventListener('click', openDlPicker);
  els.btnDlPickerClose.addEventListener('click', closeDlPicker);
  els.dlPickerBackdrop.addEventListener('click', (e) => {
    if (e.target === els.dlPickerBackdrop) closeDlPicker();
  });

  els.btnDlPickerGo.addEventListener('click', async () => {
    const st = currentStreams[pickedStreamIdx];
    if (!st) return;
    const sub = pickedSubIdx >= 0 ? currentSubtitles[pickedSubIdx] : null;
    const base = buildCleanFileBase();
    const mp4Name = `${base} [${st.label}].mp4`;
    const subName = sub ? `${base} [${st.label}].${sub.lang}.srt` : '';
    try {
      // 1. Send MP4 via movieboxwatch.com origin so IDM / MDM intercepts with real Referer
      await dispatchExternalDownloads([{ url: st.url, filename: mp4Name }]);
      // 2. Auto-save matching .SRT directly via chrome.downloads (bypasses Brave multi-download block!)
      let subSaved = false;
      if (sub && sub.url) {
        try {
          await sendBg({ action: 'MB_DOWNLOAD_SUBTITLE', url: sub.url, filename: subName });
          subSaved = true;
        } catch (subErr) {
          showToast(`MP4 sent, but subtitle failed: ${subErr.message}`);
        }
      }
      closeDlPicker();
      if (subSaved) {
        showToast(`MP4 sent to IDM/MDM + saved ${subName}`);
      } else if (!sub) {
        showToast(`Sent ${mp4Name} to IDM / MDM`);
      }
    } catch (err) {
      showToast(`Download failed: ${err.message}`);
    }
  });

  els.btnDlPickerEf2.addEventListener('click', () => {
    const st = currentStreams[pickedStreamIdx];
    if (!st) return;
    const sub = pickedSubIdx >= 0 ? currentSubtitles[pickedSubIdx] : null;
    const base = buildCleanFileBase();
    const lines = [
      '<',
      st.url,
      'referer: https://movieboxwatch.com/',
      '>',
    ];
    if (sub && sub.url) {
      lines.push('<', sub.url, 'referer: https://movieboxwatch.com/', '>');
    }
    const blob = new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base} [${st.label}].ef2`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 8000);
    closeDlPicker();
    showToast(`Saved IDM batch file (${st.label}.ef2)`);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.dlPickerBackdrop.hidden) {
      e.preventDefault();
      e.stopPropagation();
      closeDlPicker();
      return;
    }
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else els.stage.requestFullscreen().catch(() => {});
    } else if (e.key === 'm' || e.key === 'M') { els.video.muted = !els.video.muted; syncVolumeUI(); }
    else if (e.key === 'l' || e.key === 'L') { document.body.classList.toggle('lights-out'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); smoothSeekBy(10); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); smoothSeekBy(-10); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); adjustVolumeBy(0.05); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); adjustVolumeBy(-0.05); }
    else if (e.key === 'c' || e.key === 'C') { els.btnCcQuick.click(); }
    else if (e.key === 'n' || e.key === 'N') { stepEpisode(1); }
    else if (e.key === 'p' || e.key === 'P') { stepEpisode(-1); }
  });

  async function init() {
    settings = await Store.getSettings();
    subStyle = Object.assign({}, DEFAULT_SUB_STYLE, settings.subStyle || {});
    syncSubStyleUI();
    renderSpeedMenu();
    syncVolumeUI();
    syncPlayState();

    if (!initialDp) {
      setLoader(false);
      setError(true, 'No Title Selected', 'Open MovieBox and click any movie or series, or search inside the extension popup.');
      return;
    }

    if (initialTitle) els.title.textContent = initialTitle;
    setLoader(true, 'Fetching MovieBox metadata...');
    try {
      media = await sendBg({ action: 'MB_GET_DETAIL', detailPath: initialDp });
      if (media.isSeries) {
        curSeason = initialSe || (media.seasons[0]?.season || 1);
        curEpisode = initialEp || 1;
      } else {
        curSeason = 0;
        curEpisode = 0;
      }
      renderOverview();
      renderEpisodes();
      await syncBookmarkBtn();
      await loadCurrentEpisode(true);
    } catch (err) {
      setLoader(false);
      setError(true, 'Title Lookup Failed', err.message);
    }
  }

  init();
})();
