# Injust Releases

A local macOS app where Injust plans albums, EPs and singles from the first idea to the release: production stages per song, release plans counted back from the release date, and links to the local files (Logic projects, bounces, masters, artwork, notes) without ever uploading, moving or changing them.

## Develop

```bash
nvm use            # Node 22 for the tooling; tests run on Electron's own Node 24
npm install
npm run dev        # electron-vite dev server, data in "Injust Releases (dev)"
npm run qa         # lint, typecheck, layers, unit + integration tests, e2e
```

See [`CLAUDE.md`](CLAUDE.md) for the architecture and the house rules, and [`docs/business/`](docs/business/README.md) for the business rules.

## Package

```bash
npm run icons      # renders build/icon.svg to build/icon.icns
npm run dist       # ad-hoc signed, unnotarised arm64 dmg in dist/
```

A dmg built on this Mac opens directly. A copy that was downloaded or AirDropped carries the quarantine attribute; clear it once after copying the app to Applications:

```bash
xattr -dr com.apple.quarantine "/Applications/Injust Releases.app"
```

## Data

The database lives in `~/Library/Application Support/Injust Releases/injust-releases.sqlite` and never moves. Keep it out of Nextcloud; use the JSON backups for that.
