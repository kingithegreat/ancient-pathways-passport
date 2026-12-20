# Ancient Pathways — Interactive Explorer Passport Web App

A zero-dependency, offline-ready, installable web app (PWA) featuring all **15 civilizations (Seasons 1–3)**, **45 quiz questions**, **30 Myth Buster Blitz cards**, **3 playable mini-games**, **17 unlockable Hero Collector Cards**, **animated Flappy world-map leaps**, **Web Audio sound effects**, and a **high-resolution printable PNG/PDF Explorer Certificate** (`2400×1700`).

## Local Preview (One Click)
Double-click `launch_passport.bat` on Windows, or run:
```powershell
python -m http.server 8765 --directory "C:\Users\adenk\Desktop\Ancient Pathways\explorer_passport"
```
Then open `http://localhost:8765`.

*(You can also double-click `index.html` directly — `data/passport_data.js` loads offline without CORS errors. Use the local server or live HTTPS host for PNG certificate downloads and PWA offline caching.)*

## Free 1-Minute Hosting Options
This folder is 100% static HTML/CSS/JS + optimized images (`~8.7 MB` total) — no backend or database required:
- **Vercel / Netlify:** Drag and drop this folder directly into Netlify Drop or connect via Vercel CLI.
- **Cloudflare Pages / GitHub Pages:** Push the folder and serve from root (`/`).
- **QR Code Tie-In:** Link the QR code in your KDP picture books and Teacher Packs straight to your hosted Passport URL!

## Rebuild From Franchise Source Data
Whenever you update `pipeline/anim/travel_map.py`, `pipeline/anim/overlay_cues.py`, or `scripts/build_franchise_kit.py`:
```powershell
python scripts/build_explorer_passport.py
```
