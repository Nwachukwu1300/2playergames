# Stage 11 progress: free distribution

**Status:** Web app, home screen setup and server origin check are written, checked and on PR (branch `stage-11-free-distribution`). Not deployed. Web app live at https://tussle-game.vercel.app (same-phone play works). **Blocker:** the game server was never deployed to Render, and `twoplayergames.onrender.com` (the app's default) is someone else's, so online play is broken everywhere until the server is deployed. The service is now named `tussle-server` and the app already points at `https://tussle-server.onrender.com` (free name as of 2026-12-09), so deploying `render.yaml` is the only step left for online play.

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
- **No new dependencies.**

## Done
- PR #7 (Stage 10) merged into main as c9bd02b.
- Web switches, home screen files (`app/public/index.html`, `manifest.json`, icons 180/192/512), `app/vercel.json`, app name, server origin check and tests, stages.md: 056e51d.
- Vercel project `tussle` created and deployed; https://tussle-game.vercel.app serves the app, manifest, icons and invite paths (checked with curl and a browser). render.yaml `WEB_APP_URL` set to it: this commit.

## Next steps
1. Deploy the server on Render from `render.yaml` (service `tussle-server`, free plan). Claude can do it through the Render connector once Lord Soma approves its sign-in (link given 2026-12-09); otherwise dashboard: New > Blueprint > this repo. Check `https://tussle-server.onrender.com/health`. If Render gave another address, update `app/src/net/online.ts` and `app/__tests__/net/hub.test.ts`.
2. Redeploy the web app so it uses the new server address (push to main after merge, or redeploy the branch).
3. Test the hosted site in a phone-sized browser: same-phone match, host and join online, invite link.
4. Lord Soma: `! /Volumes/storage/.tools/bin/eas login` (eas-cli is installed there; not logged in as of 2026-12-08). Build the APK only after step 2, since the server address is baked into the APK. Then, with OK: `eas init` and `eas build -p android --profile preview`.
5. Lord Soma: OK to create a GitHub release with the APK and the "install unknown apps" note.
6. Lord Soma tries it on real phones (Stages 8 to 11 untested on hardware).

## Blocked / waiting on Lord Soma
- Approve the Render connector sign-in (or deploy `render.yaml` by hand).
- `! /Volumes/storage/.tools/bin/eas login`.
- EAS login and OK to build.
- OK to create the GitHub release.
- OK to merge this stage's PR.

## Check commands (run in app/ unless noted)
- `npx tsc --noEmit`: pass, no errors
- `npx expo lint`: pass, exit 0
- `npx jest`: 12 suites, 233 tests, all pass
- `cd server && npx tsc --noEmit`: pass
- `cd server && npm test`: 6 tests, all pass (new: origin check)
- `npx expo export --platform web`: pass, exit 0 (32 s with a warm cache; the first run took 19 min)
- Browser test (Playwright, 390x844, local export): home loads with no console errors; Local mode hidden; same-phone Tic Tac Toe round won; online host and join between two isolated tabs against a local server with `WEB_APP_URL` set, move passed host to guest, no console errors

## Links
- Stage 10 PR: https://github.com/Nwachukwu1300/2playergames/pull/7 (merged)
- Repo: https://github.com/Nwachukwu1300/2playergames (public)
- Stage 11 PR: https://github.com/Nwachukwu1300/2playergames/pull/8
- Web URL: https://tussle-game.vercel.app (first deploy dpl_FfMZf78BeM6oeTv5nCyUGYXWpLdq, from branch commit 4003c4c, as production)
- APK: none yet

## Gotchas found
- `tussle.vercel.app` is someone else's site; a Vercel project only gets `<name>.vercel.app` when it's free, otherwise only team links that sit behind Vercel login (standard protection). Fix: add a free `.vercel.app` name as a project domain.
- The Vercel CLI isn't logged in on this Mac and waits at a login prompt; the Vercel connector (MCP) is logged in and did the deploy.
- Killing an `npx` run midway can leave npm's cache lock behind (`ECOMPROMISED`). Make sure no other npm runs, then retry. eas-cli now installs to `/Volumes/storage/.tools`.
- **`https://twoplayergames.onrender.com` is someone else's app** (Render answers with a Python gunicorn server and 404 on `/health`). Render gives a different subdomain when the name is taken, so our server (if deployed) lives elsewhere. This breaks online play on the phone apps too, not just web.
- Pressing Enter in the join code box and then tapping Join quickly joins twice; the second try shows "That room already has two players" while the first did join. Seen in the browser test; same code path on phones. Not fixed (outside this stage).
- Web export takes about 19 minutes on the USB drive. Never run it alongside jest or Metro.
- React Native's native WebSockets send an Origin header equal to the server's own address (Android and iOS), so the origin check must allow that as well as no Origin at all.
- `ws` types leave the `verifyClient` argument untyped; annotate it or server tsc fails.
- In a jest `isolateModules` block, set `Platform.OS` on the `react-native` required inside the block; the outer copy is a different object.
- The old server test used `bomb` as a "not playable" game, but Stage 8 made it playable; it now uses `not-a-game`.
- Expo SDK 58 makes no web manifest from app.json; `app/public/` is copied into `dist/` as is. Don't put files in `public/assets/` (Metro reserves `/assets`).
- An iPhone home screen web app has its own storage, separate from Safari, and links (like invites) open in Safari, not in the installed app.
