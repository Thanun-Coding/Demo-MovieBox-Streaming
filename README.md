<div align="center">

<img src="docs/assets/banner-hero.png" alt="Demo - MovieBox Streaming Banner" width="100%" />

# Demo - MovieBox Streaming

**Direct 4K / 1080p MP4 Cinema Studio, Multi-Language Subtitle Engine (Khmer, English & more), 1-Click Downloader, and Zero-Redirect Browsing directly on MovieBox.**

![Version](https://img.shields.io/badge/version-1.0.0-ff2e63?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Manifest-V3-ffb020?style=for-the-badge)
![Browsers](https://img.shields.io/badge/Browsers-Chrome%20%7C%20Edge%20%7C%20Brave%20%7C%20Opera-10b981?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-8b5cf6?style=for-the-badge)

</div>

---

## Key Features

- **Zero-Redirect Seamless Browsing:** Intercepts MovieBox card clicks across **Home**, **Movie**, **TV Show**, **Animation**, **Midnight**, and **Most Watched** — suppressing MovieBox's intrusive hover-expand popups and external domain redirects so you can watch right on top of the page in an **In-Page Cinema Modal** (with instant **← Back to MovieBox**) or **Full Studio Tab**.
- **Direct 4K / 1080p / 720p / 480p MP4 Streaming:** Resolves direct MovieBox CDN MP4 streams via Manifest V3 `declarativeNetRequest` header injection and anti-decoy validation — no third-party ad iframes, with automatic stream failover if any quality fails.
- **100% Custom Cinema Player UI (Zero Default Browser Controls):**
  - Custom animated coral-amber timeline seekbar with buffered track & hover timestamp tooltip.
  - Silky-smooth `-10s` / `+10s` seeking with floating YouTube-style HUD and 400ms-debounced transparent buffering ring (zero black-screen flicker).
  - Custom glassmorphic popovers for **Quality Switching** (preserves playback position), **Playback Speed (`0.75x–2x`)**, and **Subtitles (`S / M / L`)**.
  - **Lights-Out Mode (`L`)**, **Picture-in-Picture**, **Fullscreen (`F`)**, **Resume Watching**, and **Auto-Next Episode**.
- **Multi-Language Subtitles (Khmer, English & more):** Fetches official MovieBox `.srt` captions, converts them on-the-fly to WebVTT for crisp playback, and supports 1-click `.srt` downloads.
- **1-Click Direct MP4 & SRT Downloader:** Dedicated Downloader drawer listing every available resolution with exact file sizes (`MB` / `GB`), one-click browser download into `Downloads/Demo-MovieBox/`, and copyable direct stream URLs.
- **Unfiltered Ranked Popup Search & Trending Now:** Search MovieBox right inside the extension popup (combines multi-page unfiltered search + live SSR blockbuster index with exact-match ranking), or browse **Trending Now** and **Continue Watching / Watchlist** (with per-item delete & Clear All).
- **Master ON / OFF Power Switch & Ad Shield:** Instant **ON / OFF** toggle in the Popup header (auto-reloads MovieBox tabs, updates extension badge, and toggles the built-in `declarativeNetRequest` ad/popunder shield).

---

## Installation

### Chrome / Edge / Brave / Opera / Vivaldi / Arc (Chromium)

1. Download **`Demo-MovieBox-Streaming-v1.0.0-chromium.zip`** from the [Releases](https://github.com/Thanun-Coding/Demo-MovieBox-Streaming/releases) page (or clone this repository).
2. Extract the ZIP to a permanent folder on your computer.
3. Open your browser's Extensions page:
   - **Chrome:** `chrome://extensions/`
   - **Edge:** `edge://extensions/`
   - **Brave:** `brave://extensions/`
   - **Opera:** `opera://extensions/`
4. Enable **Developer mode** (top-right toggle).
5. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
6. Open [`https://movieboxwatch.com/`](https://movieboxwatch.com/) and click any poster to watch immediately!

---

## Studio Player Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `Space` | Play / Pause |
| `←` / `→` | Seek Backward / Forward 10 seconds |
| `F` | Toggle Fullscreen |
| `M` | Toggle Mute |
| `L` | Toggle Cinema Lights-Out Mode |
| `N` / `P` | Next / Previous Episode (TV Series) |
| `ESC` | Close In-Page Cinema Modal & Return to MovieBox |

---

## Build Release Package & Run Verification

From the project root in Windows PowerShell:

```powershell
# Run automated Manifest V3, pure-logic, and live MovieBox API checks
node .\tests\verify-extension.mjs

# Build clean distributable ZIP + SHA256SUMS inside dist/
powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1
```

Outputs:
- `dist/Demo-MovieBox-Streaming-v1.0.0-chromium.zip`
- `dist/SHA256SUMS.txt`

---

## Project Structure

```text
├── manifest.json            # Manifest V3 extension configuration
├── background/              # Service worker: MovieBox API, DNR dynamic Referer, downloads
├── content/                 # Thumbnail hover curtain, click interceptor, Cinema Modal
├── player/                  # 100% custom Cinema Studio Player & Direct MP4/SRT Downloader
├── popup/                   # 3-tab Dark Cinema Popup (Home, Search/Trending, Settings)
├── rules/                   # MV3 declarativeNetRequest API/CDN headers & Ad Shield rules
├── shared/                  # Pure MovieBox API engine (MD5, SRT->VTT, SSR index) & storage
├── icons/                   # Custom coral-amber cinema box icon set (16 / 48 / 128 px)
├── docs/assets/             # Hero banner for repository presentation
├── scripts/                 # Release ZIP & SHA-256 checksum packager
└── tests/                   # End-to-end automated verification suite
```

---

## License

Released under the [MIT License](LICENSE).
