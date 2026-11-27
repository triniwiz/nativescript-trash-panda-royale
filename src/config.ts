import { isAndroid } from '@nativescript/core';

/**
 * The Colyseus server the game joins. Set VITE_SERVER_URL (in .env, or the environment of
 * `npm run <platform>`) to play on your own, e.g. `ws://localhost:2567` with `npm run server`.
 * Unset, it's the public server the web build plays on (upstream's .env.client), so you play
 * alongside browsers.
 *
 * The Android emulator reaches the host machine at 10.0.2.2, not localhost.
 */
export function serverUrl(): string {
  const url: string = import.meta.env?.VITE_SERVER_URL || 'https://demos.colyseus.cloud/trash-panda-royale';
  return isAndroid ? url.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, '//10.0.2.2') : url;
}
