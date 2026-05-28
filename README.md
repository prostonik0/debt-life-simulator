# Debt Life Simulator

Dark minimalist 2D idle/clicker MVP for Android packaging. The game is built as a tiny offline HTML5 app, so it can run in a browser now and be wrapped with Capacitor for Google Play later.

## What is included

- Main menu with four lifestyles: Factory Worker, Freelancer, Illegal Hustle, Student Life.
- Gameplay screen with money, debt, stress, event risk, income level, and ledger.
- Timers for idle income, debt growth, autosave, and random events.
- Random good/bad/risky events, including a risky-work choice popup.
- Local save/load through `localStorage`, plus limited offline progress.
- JSON localization files for English, Ukrainian, Russian, Polish, German, and Spanish.
- A short in-game tutorial that appears during the first minute and then stays disabled.
- Simple sound effects through the Web Audio API.
- Offline cache through a service worker.
- SVG placeholder assets for logo, app icon, and dark city backdrop.
- GitHub Actions for static checks and GitHub Pages deployment.

## Project structure

```text
www/
  index.html              Game UI
  styles.css              Dark mobile-first styling
  src/game.js             Game state, timers, events, save/load, sounds
  locales/*.json          UI, event, and tutorial translations
  assets/                 Placeholder SVG assets
  manifest.webmanifest    PWA metadata
  service-worker.js       Offline cache
capacitor.config.json     Android wrapper config
package.json              Helper scripts
README.md                 This guide
```

## Run locally

Serve the `www` folder with any static server. The game loads separate JSON locale files, so a local server is recommended.

If Node.js is installed:

```bash
npm install
npm run serve
```

Then open:

```text
http://localhost:5173
```

## Verify

```bash
npm run verify
```

The verification script checks JavaScript syntax, locale key parity, and service worker locale caching.

## Android export path

Capacitor is free and works well for this kind of small offline game.

1. Install Node.js and Android Studio.
2. Install project tooling:

```bash
npm install
```

3. Create and sync the Android project:

```bash
npm run android:init
npm run android:sync
npm run android:open
```

4. In Android Studio, build a signed Android App Bundle for Google Play.

## Gameplay balance

The MVP has a complete loop:

- Work and side jobs add money but raise stress.
- Debt grows every 5 seconds.
- Random events can add cash, debt, fees, or stress.
- Paying debt reduces debt and stress.
- Upgrades increase idle income.
- Win by clearing the debt.
- Lose through stress collapse, debt spiral, or deep negative cash.

Balance numbers are intentionally easy to edit in `www/src/game.js` inside the `LIFESTYLES` object and `EVENT_FACTORIES`.

## Localization

UI text, event text, ledger text, and tutorial messages use keys from `www/locales/*.json`. The selected language is saved in `localStorage` under the settings key.

## Tutorial

The first run shows five short atmospheric messages during the first minute: money, debt, stress, work, and risky jobs. Completion is saved in `localStorage`, so the tutorial does not repeat unless local storage is cleared.

## GitHub Pages

The repository includes a GitHub Pages workflow that deploys the `www` folder after pushes to `main`. Enable Pages with GitHub Actions as the source in the repository settings.
