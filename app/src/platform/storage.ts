import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { StorageAdapter } from '../state/persistence';

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export function createPlatformStorageAdapter(): StorageAdapter {
  if (Capacitor.isNativePlatform()) {
    return {
      async getItem(key) {
        const res = await withTimeout(Preferences.get({ key }), 2500, { value: null });
        return res.value;
      },
      async setItem(key, value) {
        await withTimeout(Preferences.set({ key, value }), 2500, undefined);
      },
      async removeItem(key) {
        await withTimeout(Preferences.remove({ key }), 2500, undefined);
      },
    };
  }

  return {
    async getItem(key) {
      try {
        return typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(key)
          : null;
      } catch {
        return null;
      }
    },
    async setItem(key, value) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore storage quota or private-mode errors gracefully
      }
    },
    async removeItem(key) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage errors gracefully
      }
    },
  };
}
