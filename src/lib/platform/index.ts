import { tauri } from './tauri';
import { web } from './web';
import type { Platform } from './types';

export const isTauri = typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;
export const platform: Platform = isTauri ? tauri : web;
export * from './types';
