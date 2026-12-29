# Changelog

All notable changes to **Demo - MovieBox Streaming** are documented in this file.

## [1.0.0] - 2026-12-29

### Added
- **Direct 4K / 1080p MP4 Engine:** Resolves full MovieBox CDN MP4 streams directly with anti-decoy filtering, dynamic per-title `declarativeNetRequest` header spoofing, and automatic stream failover.
- **100% Custom Cinema Video Player:** Built from scratch with zero default browser controls or `<select>` elements — includes animated seekbar with hover time preview, custom volume slider, playback speed popover (`0.75x–2x`), custom subtitle popover (`S / M / L`), quality switcher preserving playback timestamp, Picture-in-Picture, Fullscreen, Lights-Out mode, and YouTube-style `-10s` / `+10s` seek HUD with zero buffering flicker.
- **Multi-Language Subtitle Engine:** Automatically loads and converts MovieBox `.srt` captions (prioritizing Khmer & English) into live WebVTT tracks with 1-click `.srt` downloads.
- **Thumbnail-Only `▶ Watch Now` Hover & Redirect Blocker:** Replaces MovieBox's intrusive expanded hover-preview popup across all pages (Home, Movie, TV Show, Animation, Midnight, Most Watched) with a sleek thumbnail hover curtain and In-Page Cinema Modal (`← Back to MovieBox`).
- **3-Tab Dark Cinema Popup:** Includes Master `ON / OFF` power toggle with auto-reload, Home (Quick Open, Paste Link, Continue Watching & Watchlist with per-item delete & Clear All), Unfiltered Ranked Live Search + Trending Now, and Settings.
- **Ad & Popunder Shield:** Built-in Manifest V3 `declarativeNetRequest` ad/popunder blocker ruleset.
- **Automated Verification & Release Builder:** Added `tests/verify-extension.mjs` and `scripts/build-release.ps1` with SHA-256 checksums.
