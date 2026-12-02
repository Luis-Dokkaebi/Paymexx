import type { Transfer } from '../domain/types';

const KEY = 'paymex.transfers.v1';
const MAX_SAVED = 20;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isTransferLike(value: unknown): value is Transfer {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<Transfer>;
  return typeof v.id === 'string' && typeof v.stage === 'string' && Array.isArray(v.events);
}

export function loadTransfers(store: KeyValueStore | undefined): Transfer[] {
  if (!store) return [];
  try {
    const parsed: unknown = JSON.parse(store.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isTransferLike) : [];
  } catch {
    return [];
  }
}

/** Upserts a transfer (newest first) and returns the new list. */
export function saveTransfer(store: KeyValueStore | undefined, transfer: Transfer): Transfer[] {
  const others = loadTransfers(store).filter((t) => t.id !== transfer.id);
  const next = [transfer, ...others].slice(0, MAX_SAVED);
  try {
    store?.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked (private mode): history simply isn't persisted.
  }
  return next;
}

export function browserStore(): KeyValueStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
