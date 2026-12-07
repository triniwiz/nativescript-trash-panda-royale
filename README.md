# Trash Panda Royale for NativeScript

![Raccoons steal an ice-cream van and a pest-control car in front of a PixiJS + Colyseus billboard](docs/screenshot.webp)

[Trash Panda Royale](https://github.com/pixijs/open-games/tree/main/trash-panda-royale), the PixiJS 3D + Colyseus battle royale, as a native app for Windows, Xbox, Linux, iOS and Android. It draws with [`@nativescript/canvas`](https://github.com/NativeScript/canvas) (WebGL 2), and the start screen is React with [MasonKit](https://github.com/triniwiz/nativescript-mason). There's no browser and no WebView.

> Work in progress. See [Status](#status).

## Getting started

```bash
npm install --force   # --force: @nativescript/linux declares Linux only
npm run windows       # or: linux, ios, android, xbox (see below)
```

The prerequisites are the same as the [canvas starter template](https://github.com/triniwiz/nativescript-canvas-starter-template)'s. Windows needs the .NET 10 SDK and Developer Mode, and Linux needs GTK 4 (x64 or arm64, glibc 2.28+).

### Xbox

The game runs on a retail Xbox Series X|S or Xbox One in Developer Mode, through [`@nativescript/xbox`](https://www.npmjs.com/package/@nativescript/xbox). You can build and deploy from macOS, Linux or Windows; nothing is compiled.

**1. Put the console in Developer Mode** (one time, per [Microsoft's guide](https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/devkit-activation)):

1. On the console, install and open the [Xbox Dev Mode](https://www.microsoft.com/p/xbox-dev-mode/9nljhzjrn0f4) app from the Store. It shows an activation code.
2. [Register an app developer account in Partner Center](https://developer.microsoft.com/store/register), then enter the code at [partner.microsoft.com/xboxconfig/devices](https://partner.microsoft.com/xboxconfig/devices) and choose **Agree and activate**.
3. When the console finishes activating, choose **Switch and restart** in the Dev Mode app. The console restarts into **Dev Home**.

Retail games and apps don't run in Developer Mode. To go back, choose **Leave Dev Mode** under **Quick Actions** in Dev Home; the Dev Mode app's **Switch and restart** returns you to Developer Mode.

**2. Turn on Device Portal:** in Dev Home, under **Remote Access**, open **Remote Access Settings**, check **Enable Xbox Device Portal**, and under **Authentication** set a user name and password. The console's address is listed under **Remote Access** on the Home tab.

**3. Run the game:**

```bash
export NS_XBOX_HOST=192.168.1.20      # the console's IP from Dev Home
export NS_XBOX_USER=me                # the Device Portal user name and password
export NS_XBOX_PASSWORD=secret
npm run xbox
```

The first deploy uploads the whole app and takes a few minutes; later runs only send what changed. `console.log` output streams to the terminal. Play with a controller: on the start screen **A** plays, **X** rolls a new name and **Y** picks a random outfit, and in a round the menu button shows all the buttons.

On Xbox, V8 runs without a JIT and shaders compile with FXC, so the first round's warm-up takes about 10 seconds.

### Which server

Out of the box the app joins the public server that the [web build](https://pixijs.io/open-games/trash-panda-royale) plays on, so you play alongside browsers. To use your own:

```bash
npm run server                                       # upstream's Colyseus server on :2567
echo "VITE_SERVER_URL=ws://localhost:2567" > .env    # then npm run <platform>
```

The Android emulator reaches `localhost` through `10.0.2.2`, which `src/config.ts` substitutes. A round starts once two raccoons are in.

## How it's put together

| Path | What it is |
| --- | --- |
| `src/client`, `src/shared` | Upstream's game, ported (see below). `shared` is unchanged. |
| `src/server`, `src/app.config.ts` | Upstream's server, unchanged. `server/index.ts` runs it (`npm run server`). It isn't part of the app bundle. |
| `src/game/host.ts` | Upstream's `main.ts` without the page: boots PixiJS on the native canvas, loads, builds the town, runs the menu's live preview, joins. |
| `src/ui` | The start screen (upstream's `index.html` and `OutfitPicker`) in React with MasonKit: loading screen, name tag, wardrobe, credits, PLAY!. |
| `src/platform/env.ts` | The browser the game expects: Web Audio (`@nativescript/audio-context`), gamepads (`@nativescript/canvas-gamepad`), its fonts, app-relative URLs, plus the WebGL 2 fixes `@pixi/3d` needs (`patches.ts` and `dom-gaps.ts`, from the pixijs-3d port). |
| `src/assets`, `src/fonts` | Upstream's `public/assets`, and the two Google Fonts it uses. `npm run assets` refreshes both. |

### Changes to upstream's client

- **Models:** shipped decoded. Upstream's GLBs are meshopt-compressed and decoded with WebAssembly, which iOS (jitless V8) and the Windows and Linux runtimes (JavaScriptCore) don't run. `scripts/sync-assets.mjs` decodes them at build time: 1.9 MB becomes 4.2 MB, with the textures still shared by URL.
- **Input (`Controls.ts`):** keys, pointer and wheel come from the game canvas, not `window`. There's no pointer lock, so the behind-the-back camera turns with the mouse's travel while "captured" (Esc lets go).
- **Menu stage (`MenuStage.ts`):** the stage is a MasonKit view. Its `touch` gestures become the pointer events it listened for, and layout changes stand in for `ResizeObserver`.
- **Network (`Game.ts`):** the server URL comes from `src/config.ts`. The `?netdebug=1` panel is gone (it's HTML).

## Status

Runs on the iOS Simulator, the Android emulator, Windows (`@nativescript/windows` 1.0.0-beta.29), Xbox Series X (`@nativescript/xbox` 0.1.0-alpha.1) and Linux (`@nativescript/linux` 0.1.0-alpha.8): loading screen, start screen, joining a room, playing.

**Input:** keyboard, mouse (hover moves need `@nativescript/canvas` 3.0.15 or later), gamepads through `@nativescript/canvas-gamepad` (`navigator.getGamepads` in `src/platform/env.ts`), and on-screen controls on touch screens (`src/client/TouchControls.ts`).

Known gaps:

- **Look:** no hover brightening or sheen on PLAY!, and the sheet appears without upstream's slide.

## Credits

The game is [pixijs/open-games](https://github.com/pixijs/open-games) (MIT, see `LICENSE.upstream`), from commit `efc2e69` (`UPSTREAM_REF` in `scripts/sync-assets.mjs`). Fonts: Bebas Neue and Barlow Semi Condensed (SIL Open Font License).
