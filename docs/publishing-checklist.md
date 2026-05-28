# Publishing Checklist

## GitHub

- Create a public GitHub repository.
- Push this project to the `main` branch.
- In repository settings, enable GitHub Pages with GitHub Actions as the source.
- Confirm the `Static Checks` workflow passes.
- Confirm the `Deploy GitHub Pages` workflow publishes the `www` folder.

## Android

- Install Node.js and Android Studio.
- Run `npm install`.
- Run `npm run android:init`.
- Run `npm run android:sync`.
- Open Android Studio with `npm run android:open`.
- Replace placeholder icons before store release if desired.
- Build a signed Android App Bundle.
- Use `PRIVACY.md` as the basis for the Google Play privacy policy.

## Before Release

- Test on a low-end Android device.
- Clear local storage and verify the tutorial appears once.
- Switch through all six languages.
- Check German and Polish UI labels on small screens.
- Play until both win and loss states can be reached.
