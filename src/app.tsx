// Polyfills, the DOM React renders into, the elements it can use (MasonKit's, <canvas>), and
// the browser the game expects (src/platform/env.ts). Must load first.
import './dom';
import { Application } from '@nativescript/core';
import { startReactApp } from '@nativescript-community/react';
import { GameScreen } from './ui/GameScreen';

startReactApp({ Application, root: GameScreen });
