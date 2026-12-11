# Stage 11 progress: free distribution

**Status:** Stage 11 merged into main (PR #8, 24217e7) and live from main: server on Render, web app on Vercel, APK on GitHub release v1.0.0. Left: real-phone testing.

## Decisions made
- **App name: Tussle** (display name, home screen name, slug `tussle`). Bundle ids stay `com.nwachukwu1300.twoplayergames` and the link scheme stays `twoplayergames`, so existing invite links keep working.
- **Repo made public** (2026-12-08) so a GitHub release can host the APK for friends. Secret scan of all history found nothing. Commit emails stay as they are (Lord Soma's choice).
- **Hosting: Vercel**, free Hobby plan, project `tussle` (team `mmesomas-projects-42c97e8c`), root folder `app`, linked to the GitHub repo so every push to main redeploys production. Address `tussle-game.vercel.app` (Lord Soma's pick; `tussle.vercel.app` is someone else's). Serves from the site root and sends every path to the app, so invite links `/j/CODE` open the join screen.
- **Hidden on web:** the Local (same WiFi) mode, via `Platform.OS === 'web'` in `ModePicker.tsx`. The QR scanner and native socket code only load from Local, which sits in its own lazy chunk, so the web build never runs them.
- **Haptics on web:** no change. expo-haptics has its own web fallback and every call already has `.catch`.
- **Sound on web:** the first tap or click plays every sound muted once, so Safari allows sounds that play later without a tap (wins, the bomb).
- **Reduced motion on web:** no change. Reanimated reads the browser's prefers-reduced-motion setting.
- **Touch on real-time boards:** no change. Boards already set `touchAction: 'none'`, and react-native-web turns browser touches into the same multi-touch events. Not tested with two thumbs on a real iPhone.
- **Pinch zoom:** blocked on boards (touchAction none) and double-tap zoom blocked everywhere (`touch-action: manipulation`). Page pinch zoom left on for readability.
- **Status bar:** `default` (dark text on a light bar), which suits the cream background.
- **CORS / origin check:** the server used to answer every website (`access-control-allow-origin: *`). Now POST /rooms and the WebSocket accept: no Origin (tests, tools), the server's own address (React Native's native WebSocket sends this), and `WEB_APP_URL` (render.yaml). Anything else gets 403 or a refused socket. CORS header only for `WEB_APP_URL`, with `vary: origin`. The app still posts as text/plain, so browsers send no preflight.
- **No service worker:** iPhone does not need one to install to the home screen, and online play needs the internet anyway.
- **Game server: Render free plan**, blueprint `tussle` (exs-dccktb40916s73845m2g), service `tussle-server-hqqr` (srv-dccktedbedkc73ej3uqg, Oregon) at https://tussle-server-hqqr.onrender.com. Render added the `-hqqr` suffix itself. Deployed by Claude through the Render connector.
- **Expo project:** `tussle` under account `somadevvs-team` (id a83b5982-dac5-4660-b9a6-2a268bcab04d). Android keystore made and kept by EAS. `eas init` also tried to write an Android permissions list into app.json; dropped, since the plugins already add what they need.
- **No new dependencies.**

## Done
- PR #7 (Stage 10) merged into main as c9bd02b.
- Web switches, home screen files (`app/public/index.html`, `manifest.json`, icons 180/192/512), `app/vercel.json`, app name, server origin check and tests, stages.md: 056e51d.
- Vercel project `tussle` created and deployed; https://tussle-game.vercel.app serves the app, manifest, icons and invite paths (checked with curl and a browser). render.yaml `WEB_APP_URL` set to it: f3f5296.
- Render server deployed from render.yaml; app and test pointed at it: f30a3c6. Live smoke test 6/6 after 94799b3.
- App linked to the Expo project: a8a8e52. APK built on EAS (build 044ea48d, free queue, about 25 min). Checked inside: package com.nwachukwu1300.twoplayergames, label Tussle, server tussle-server-hqqr, all four CPU types.
- PR #8 merged into main as 24217e7 (2026-12-11). Render blueprint and service switched to `main` and redeployed the merge commit; Vercel production deployed main (dpl_FK3UMMj3qwptUwsYFTYSQHWdCbGX). Both checked live.
- GitHub release v1.0.0 with the APK and install notes (Android unknown sources, Play Protect, iPhone Add to Home Screen); public download checked by checksum.
- Web app redeployed (dpl_7b7k7ku98dPHf74QUy7aCRvG7TwV, commit f30a3c6); its online chunk uses tussle-server-hqqr.
- Live online test, 2026-12-09, Playwright at 390x844: host on https://tussle-game.vercel.app made room SFKL2A on the Render server; a second isolated browser opened the invite link /j/SFKL2A and landed in the match; a Tic Tac Toe move each way arrived; no console errors.
- Add to Home Screen popup (`app/src/components/InstallHint.tsx`): shows on every visit from an iPhone or iPad browser, never in the home screen app (`navigator.standalone` or display-mode standalone). Checked in Playwright with an iPhone user agent: shows, closes, shows again on reload, hidden when standalone.

## Next steps
1. Lord Soma tries it on real phones (Stages 8 to 11 untested on hardware): APK on Android including same WiFi, web app added to an iPhone home screen.

## Blocked / waiting on Lord Soma
- Real-phone testing.

## Check commands (run in app/ unless noted)
- `npx tsc --noEmit`: pass, no errors
- `npx expo lint`: pass, exit 0
- `npx jest`: 12 suites, 233 tests, all pass
- `cd server && npx tsc --noEmit`: pass
- `cd server && npm test`: 6 tests, all pass (new: origin check)
- Live server: `cd server && SERVER_URL=https://tussle-server-hqqr.onrender.com WEB_APP_URL=https://tussle-game.vercel.app node --test dist/smoke.test.js` (after `npm test` builds it): 6/6. Don't run it more than about 3 times in 10 minutes: the server allows 20 new rooms per address per 10 minutes, after which it answers busy and the test fails at "both players in".
- `npx expo export --platform web`: pass, exit 0 (32 s with a warm cache; the first run took 19 min)
- Browser test (Playwright, 390x844, local export): home loads with no console errors; Local mode hidden; same-phone Tic Tac Toe round won; online host and join between two isolated tabs against a local server with `WEB_APP_URL` set, move passed host to guest, no console errors

## Links
- Stage 10 PR: https://github.com/Nwachukwu1300/2playergames/pull/7 (merged)
- Repo: https://github.com/Nwachukwu1300/2playergames (public)
- Stage 11 PR: https://github.com/Nwachukwu1300/2playergames/pull/8 (merged)
- Web URL: https://tussle-game.vercel.app (latest deploy dpl_7b7k7ku98dPHf74QUy7aCRvG7TwV, commit f30a3c6)
- Server: https://tussle-server-hqqr.onrender.com (Render dashboard https://dashboard.render.com/web/srv-dccktedbedkc73ej3uqg)
- EAS build: https://expo.dev/accounts/somadevvs-team/projects/tussle/builds/044ea48d-7ae9-4af8-a2e9-9ef116883352
- APK: https://github.com/Nwachukwu1300/2playergames/releases/download/v1.0.0/Tussle-1.0.0.apk (release https://github.com/Nwachukwu1300/2playergames/releases/tag/v1.0.0, 113 MB, SHA-256 223bb2074a3c0b473b55dbc653eda0dd08c28f0369b49510588ced7b4bc7d570; local copy /Volumes/storage/builds/tussle/Tussle-1.0.0.apk)

## Gotchas found
- The APK asks for permissions Expo adds by default that the game doesn't need (READ/WRITE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW). Could be blocked with `android.blockedPermissions` in app.json in a later build. Not done.
- The storage drive ignores letter case: `tussle.apk` and `Tussle.apk` are the same file.
- `tussle.vercel.app` is someone else's site; a Vercel project only gets `<name>.vercel.app` when it's free, otherwise only team links that sit behind Vercel login (standard protection). Fix: add a free `.vercel.app` name as a project domain.
- The Vercel CLI isn't logged in on this Mac and waits at a login prompt; the Vercel connector (MCP) is logged in and did the deploy.
- Killing an `npx` run midway can leave npm's cache lock behind (`ECOMPROMISED`). Make sure no other npm runs, then retry. eas-cli now installs to `/Volumes/storage/.tools`.
- **Render's proxy holds a closed WebSocket open on the server side about 10 s** (about 20 s if the connection just drops), though the client gets its close reply in 0.2 s. So when a player quits online, the other sees them as present for about 10 s. ws `closeTimeout` doesn't help (tried, reverted). A fix would need an app-level "bye" message; not done.
- **`https://twoplayergames.onrender.com` is someone else's app** (Render answers with a Python gunicorn server and 404 on `/health`). Render gives a different subdomain when the name is taken, so our server (if deployed) lives elsewhere. This breaks online play on the phone apps too, not just web.
- Pressing Enter in the join code box and then tapping Join quickly joins twice; the second try shows "That room already has two players" while the first did join. Seen in the browser test; same code path on phones. Not fixed (outside this stage).
- Web export takes about 19 minutes on the USB drive. Never run it alongside jest or Metro.
- React Native's native WebSockets send an Origin header equal to the server's own address (Android and iOS), so the origin check must allow that as well as no Origin at all.
- `ws` types leave the `verifyClient` argument untyped; annotate it or server tsc fails.
- In a jest `isolateModules` block, set `Platform.OS` on the `react-native` required inside the block; the outer copy is a different object.
- The old server test used `bomb` as a "not playable" game, but Stage 8 made it playable; it now uses `not-a-game`.
- Expo SDK 58 makes no web manifest from app.json; `app/public/` is copied into `dist/` as is. Don't put files in `public/assets/` (Metro reserves `/assets`).
- An iPhone home screen web app has its own storage, separate from Safari, and links (like invites) open in Safari, not in the installed app.
