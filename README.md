# SCP-Overlay

Overlay is a floating study and reminder tool for Windows. It stays on top of other windows and holds timers, alarms, reminders, a calculator, checklists, notes, study tools and stats.

## About this project

Overlay is a personal study tool, shared as-is. AI tools wrote the code, the interface text and these docs. It was built mainly for one person's own use, so some parts are simple and some bugs may remain. Read the code before you trust it with important data. There is no warranty.

## Download

Get the newest installer from the [Releases page](https://github.com/naturefacts101-sys/SCP-Overlay/releases):

- `Overlay-Setup-<version>.exe`: installs Overlay for your user. This build updates itself.
- `Overlay-Portable-<version>.exe`: runs without an install. It does not update itself.

## Updates

The installed app checks GitHub Releases a few seconds after it starts. When a new version is ready, a notice at the top of the app has **Update** and dismiss buttons. You can also open **Settings → Update** to see your version, the latest version and the update log, or press **Ctrl+K** and pick **Check for updates**. When a new version is downloaded, press **Restart and install**.

The 2.20.0 installer and older do not have the updater. Install 2.21.0 or newer once by hand. After that, updates come from the app.

## Windows SmartScreen warning

The installer is not code-signed yet, so Windows may show "Windows protected your PC". Choose **More info → Run anyway** to install.

A signature shows a verified publisher name, and Windows can build reputation for that publisher over time. Since 2024 no certificate type removes the first SmartScreen warning at once. To sign releases, get a Windows code signing certificate from a certificate authority (an OV or EV certificate that comes as a `.pfx` file) and add these repository secrets in GitHub:

- `CSC_LINK`: base64 text of the `.pfx` file, or a URL to it.
- `CSC_KEY_PASSWORD`: the password for the `.pfx` file.

The release workflow signs the app and installer with them, and electron-builder writes the publisher name into `app-update.yml` so updates are checked against the same publisher. `CSC_LINK` is for `.pfx` files only. Azure Artifact Signing (formerly Trusted Signing) also works with electron-builder, but it needs extra Azure settings (`win.azureSignOptions` plus `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET`) that are not wired up yet. A self-signed certificate does not help: Windows treats it like an unsigned app.

## Run from source

Needs Node.js 20 or newer.

    npm ci
    npm start

## Tests

    npm test

## Build a release

The release workflow in `.github/workflows/release.yml` builds on a Windows runner when you push a version tag that matches `package.json`:

    # bump "version" in package.json (for example 2.21.2), then:
    git commit -am "Release v2.21.2"
    git tag v2.21.2
    git push origin main --tags

The workflow runs the tests, builds the NSIS installer and the portable exe, writes `latest.yml` and uploads them to a GitHub Release.

To build locally on Windows:

    npm run dist

## Data and privacy

Overlay keeps your data on this PC in `%APPDATA%\Overlay`. The only network request is the update check and download from GitHub Releases. There is no account and no telemetry.

## Licenses and notices

- **SCP logo and theme.** The SCP seal and the SCP Foundation theme come from the SCP Wiki (<https://scpwiki.com/>). The SCP logo is by far2 and Aelanna, from the wiki's Foundation Iconography gallery (<https://scpwiki.com/art:foundation-icons>). SCP Foundation content and the logo are licensed under [Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (CC BY-SA 3.0). The SCP Wiki's licensing guide asks projects that use SCP content or the logo to release their work under CC BY-SA 3.0 or a compatible license. Overlay is an unofficial fan project. It is not made by, affiliated with or endorsed by the SCP Wiki or its authors.
- **Markdown.** The Notes Markdown engine (`app/notes-md.js`) is written for Overlay and uses no third-party Markdown library, so no Markdown code license applies. The Markdown syntax has no license of its own. John Gruber's Markdown.pl tool is BSD-3-Clause, and Overlay does not use it.
- **Electron.** The desktop app includes Electron 32 (MIT). Electron's `LICENSE.electron.txt` and Chromium's third-party license list `LICENSES.chromium.html` ship with the installed app.
- **electron-updater.** MIT, with these dependencies: MIT: builder-util-runtime, debug, fs-extra, js-yaml, jsonfile, lazy-val, lodash.escaperegexp, lodash.isequal, ms, tiny-typed-emitter, universalify. ISC: semver. BlueOak-1.0.0: graceful-fs, sax. Python-2.0: argparse.
- **Overlay's own code.** No license file is included yet.

## Project layout

- `app/`: the plain HTML/CSS/JS interface (no build step, no eval).
- `electron/`: desktop shell, alerts, backups, media, updater.
- `tests/`: Node tests (`node tests/<name>.js`).
- `.github/workflows/release.yml`: Windows release build.
- `TRIAGE-2.18.md` and `OVERHAUL-*.md`: ranked idea backlog and ledgers.
