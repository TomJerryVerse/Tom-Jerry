# Tom & Jerry — Cheese Chase (Free4Talk Edition)

A fast, slapstick cat-and-mouse chase game built with React, TypeScript, Tailwind CSS, and Canvas2D — designed for solo play, local 2-player, mobile touch controls, and **Free4Talk** voice rooms.

## Features
- **3 Kitchens:** Morning Kitchen, Cozy Diner, Royal Pantry (with 1–3★ mastery stars)
- **Playable Modes:** Play Jerry, Play Tom, 2 Players (shared keyboard), and Free4Talk Room Match
- **Classic Slapstick Action:** Paired mouse holes, Banana Peel traps, Chili Boost, Frying Pan Payback (`CLANG!`), wooden snap mousetraps, and **Spike** the sleeping bulldog (`POW!`)
- **Retention & Fun:** Final 15s **Fever Time (×2)**, Win Streak counter, 5 unlockable Badges/Medals, Rank Titles, and `localStorage` high-score persistence
- **Mobile Ready:** Direct touch-and-drag steering anywhere on screen with a visual target ring, responsive portrait/landscape thumb joystick, and enlarged Trap/Dash buttons
- **Audio:** Synthesized slapstick cartoon Web Audio SFX + bouncy chase music (auto-mutes when Free4Talk sets `DISPLAY_MODE = 'MINIMIZED'`)

## Free4Talk Publishing Checklist
1. Push this repository to GitHub (auto-deploy workflow is included at `.github/workflows/deploy.yml`).
2. In your GitHub repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Wait ~1 minute for the **Deploy to GitHub Pages** workflow to succeed. Both `index.html` and the `48×48 px` `icon.png` will be live publicly with relative paths (`base: './'`).
4. Test inside any Free4Talk room by adding `?app-store-dev=true` to the room URL.
5. Email **`free4talk.help@gmail.com`** with subject:
   `Request to Publish an External App on Free4Talk`

```text
App Name: Tom & Jerry
App Description: A classic slapstick Tom & Jerry cat and mouse game built for Free4Talk voice rooms. Grab cheese, bonk Tom with a pan, or play with friends!
GitHub Username: <your-github-username>
GitHub Repository: <your-repository-name>
App Path: /
Contact Email: <your-email>
```

> **Policy Note:** Free4Talk restricts copyrighted names/logos (such as trademarked *Tom & Jerry* branding). If requested during review, changing the submitted **App Name** to `Cheese Chase` keeps the game fully compliant.
