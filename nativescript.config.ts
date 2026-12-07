import { NativeScriptConfig } from '@nativescript/core';

export default {
  id: 'org.nativescript.TrashPandaRoyale',
  appPath: 'src',
  appResourcesPath: 'App_Resources',
  linux: {
    window: { title: 'Trash Panda Royale', width: 1280, height: 720 },
  },
  xbox: {
    id: 'org.nativescript.trashpanda',
    displayName: 'Trash Panda Royale',
  },
  android: {
    v8Flags: '--expose_gc',
    markingMode: 'none'
  },
  bundler: 'vite',
  bundlerConfigPath: 'vite.config.mts',
} as NativeScriptConfig;