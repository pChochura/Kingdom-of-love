// Where the game runs: 'web', or in the app 'android' or 'ios'.
export const platform = globalThis.window?.Capacitor?.isNativePlatform() ? window.Capacitor.getPlatform() : 'web';
