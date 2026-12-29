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
    stage: document.getElementById('player-stage'),
    video: document.getElementById('video-player'),
    centerPlayBtn: document.getElementById('center-play-btn'),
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
    btnSpeedMenu: document.getElementById('btn-speed-menu'),
    popSpeed: document.getElementById('pop-speed'),
    speedList: document.getElementById('speed-list'),
    btnSubMenu: document.getElementById('btn-sub-menu'),
    subPillLabel: document.getElementById('sub-pill-label'),
    popSub: document.getElementById('pop-sub'),
    subMenuList: document.getElementById('sub-menu-list'),
    subSizeSeg: document.getElementById('sub-size-seg'),
    btnQualMenu: document.getElementById('btn-qual-menu'),
    popQual: document.getElementById('pop-qual'),
    qualMenuList: document.getElementById('qual-menu-list'),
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
  let activeTrackBlobUrl = null;
  let pendingResumeSec = 0;
  let lastSavedSec = 0;
  let hideCtrlTimer = null;
  let bufferShowTimer = null;
  let seekHudTimer = null;
  let seekAccum = 0;
  let isSeeking = false;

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

  function closeAllPopovers(except = null) {
    for (const p of [els.popSpeed, els.popSub, els.popQual]) {
      if (p !== except) p.hidden = true;
    }
  }

  function showControlsTemporarily() {
    els.stage.classList.add('controls-visible');
    clearTimeout(hideCtrlTimer);
    if (!els.video.paused) {
      hideCtrlTimer = setTimeout(() => {
        if (!els.popSpeed.hidden || !els.popSub.hidden || !els.popQual.hidden) return;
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

  function applySubtitleSize(size) {
    document.body.classList.remove('sub-small', 'sub-medium', 'sub-large');
    document.body.classList.add(`sub-${size || 'medium'}`);
    for (const btn of els.subSizeSeg.querySelectorAll('.size-btn')) {
      btn.classList.toggle('active', btn.dataset.size === size);
    }
  }

  function buildCleanFileBase() {
    const title = media?.title || initialTitle || 'MovieBox';
    const epTag = media?.isSeries
      ? ` - S${String(curSeason || 1).padStart(2, '0')}E${String(curEpisode || 1).padStart(2, '0')}`
      : '';
    return `${title}${epTag}`;
  }

  function renderSpeedMenu() {
    const speeds = [0.75, 1, 1.25, 1.5, 2];
    els.speedList.innerHTML = '';
    for (const sp of speeds) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pop-item${els.video.playbackRate === sp ? ' active' : ''}`;
      b.textContent = sp === 1 ? '1x (Normal)' : `${sp}x`;
      b.addEventListener('click', () => {
        els.video.playbackRate = sp;
        els.btnSpeedMenu.textContent = `${sp}x`;
        renderSpeedMenu();
        closeAllPopovers();
      });
      els.speedList.appendChild(b);
    }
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
    els.btnQualMenu.textContent = activeStream ? activeStream.label : 'HD';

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
          await sendBg({ action: 'MB_DOWNLOAD_FILE', url: st.url, filename: fname });
          showToast(`Downloading ${fname}`);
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
      els.subPillLabel.textContent = 'CC';
      els.activeSubBadge.textContent = 'None';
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
        const fname = `${buildCleanFileBase()}.${sub.lang}.srt`;
        try {
          await sendBg({ action: 'MB_DOWNLOAD_FILE', url: sub.url, filename: fname });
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
    for (const tr of els.video.querySelectorAll('track')) tr.remove();
    if (activeTrackBlobUrl) {
      URL.revokeObjectURL(activeTrackBlobUrl);
      activeTrackBlobUrl = null;
    }
    if (idxNum < 0 || !currentSubtitles[idxNum]) {
      els.subPillLabel.textContent = 'CC';
      els.activeSubBadge.textContent = 'Off';
      renderSubtitles();
      return;
    }
    const sub = currentSubtitles[idxNum];
    els.subPillLabel.textContent = sub.lang.toUpperCase();
    els.activeSubBadge.textContent = `${sub.label} (${sub.lang.toUpperCase()})`;
    renderSubtitles();
    try {
      const { vtt } = await sendBg({ action: 'MB_FETCH_SUBTITLE', url: sub.url });
      const blob = new Blob([vtt], { type: 'text/vtt;charset=utf-8' });
      activeTrackBlobUrl = URL.createObjectURL(blob);
      const track = document.createElement('track');
      track.kind = 'subtitles';
      track.label = sub.label;
      track.srclang = sub.lang;
      track.src = activeTrackBlobUrl;
      track.default = true;
      els.video.appendChild(track);
      track.addEventListener('load', () => {
        if (els.video.textTracks[0]) els.video.textTracks[0].mode = 'showing';
      });
      setTimeout(() => {
        if (els.video.textTracks[0]) els.video.textTracks[0].mode = 'showing';
      }, 120);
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
    if (!els.video.paused && els.popSpeed.hidden && els.popSub.hidden && els.popQual.hidden) {
      els.stage.classList.remove('controls-visible');
    }
  });

  els.btnSpeedMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasHidden = els.popSpeed.hidden;
    closeAllPopovers();
    els.popSpeed.hidden = !wasHidden;
  });
  els.btnSubMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasHidden = els.popSub.hidden;
    closeAllPopovers();
    els.popSub.hidden = !wasHidden;
  });
  els.btnQualMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasHidden = els.popQual.hidden;
    closeAllPopovers();
    els.popQual.hidden = !wasHidden;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pop-anchor')) closeAllPopovers();
  });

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

  for (const btn of els.subSizeSeg.querySelectorAll('.size-btn')) {
    btn.addEventListener('click', async () => {
      const sz = btn.dataset.size;
      applySubtitleSize(sz);
      settings = await Store.saveSettings({ subtitleSize: sz });
    });
  }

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

  els.btnLights.addEventListener('click', () => document.body.classList.toggle('lights-out'));
  els.lightsVeil.addEventListener('click', () => document.body.classList.remove('lights-out'));
  els.btnOpenDl.addEventListener('click', () => {
    document.getElementById('download-column').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else els.stage.requestFullscreen().catch(() => {});
    } else if (e.key === 'm' || e.key === 'M') { els.video.muted = !els.video.muted; syncVolumeUI(); }
    else if (e.key === 'l' || e.key === 'L') { document.body.classList.toggle('lights-out'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); smoothSeekBy(10); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); smoothSeekBy(-10); }
    else if (e.key === 'n' || e.key === 'N') { stepEpisode(1); }
    else if (e.key === 'p' || e.key === 'P') { stepEpisode(-1); }
  });

  async function init() {
    settings = await Store.getSettings();
    applySubtitleSize(settings.subtitleSize || 'medium');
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
