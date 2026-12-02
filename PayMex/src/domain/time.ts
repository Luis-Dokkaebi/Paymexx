/** Mexico City has no DST since 2022: fixed UTC-6. */
export const CDMX_TZ = 'America/Mexico_City';
/** Beijing: fixed UTC+8. */
export const BEIJING_TZ = 'Asia/Shanghai';

function format(epochMs: number, timeZone: string, withSeconds: boolean): string {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
    hour12: false,
  }).format(epochMs);
}

export function timeCdmx(epochMs: number, withSeconds = false): string {
  return format(epochMs, CDMX_TZ, withSeconds);
}

export function timeBeijing(epochMs: number, withSeconds = false): string {
  return format(epochMs, BEIJING_TZ, withSeconds);
}

export function dateCdmx(epochMs: number): string {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: CDMX_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(epochMs);
}

/** yyyymmdd in Mexico City time, used inside SPEI tracking keys. */
export function ymdCdmx(epochMs: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CDMX_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(epochMs);
  return parts.replaceAll('-', '');
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
