export const formatVnd = (value: number | null | undefined): string => {
  const amount = Math.round(Number(value ?? 0));
  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(amount).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped} đ`;
};

export const formatNumber = (value: number | null | undefined): string => {
  const amount = Number(value ?? 0);
  const digits = Math.round(amount).toString();
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const parseAmount = (value: string): number => {
  const digits = value.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
};

const pad = (value: number) => value.toString().padStart(2, '0');

/**
 * The API keeps `date_of_birth` in a DATE column, so the wire value is a bare calendar date.
 * `toISOString()` would serialise the picker's local midnight as UTC and drop a day for every
 * zone east of Greenwich — Vietnam included.
 */
export const toCalendarDate = (value: Date): string =>
  `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;

/**
 * `new Date('1999-12-31')` is parsed as UTC midnight, which lands on the previous evening in
 * zones west of Greenwich. A stored calendar date has no instant, so rebuild it in local time —
 * but only when the string is a bare date; a timestamp keeps its instant.
 */
export const parseCalendarDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    const [, year, month, day] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

/** `14:30 02/11/2026` — the order the Vietnamese screens read it in. */
export const formatDateTime = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const formatTime = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const isEmptyDate = (value?: string | null): boolean =>
  !value || value.startsWith('0001-01-01');

export const addHours = (value: string, hours: number): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  date.setHours(date.getHours() + hours);
  return date.toISOString();
};

export const secondsBetween = (from: string, to: string): number => {
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.floor((end - start) / 1000);
};

export const countdownSeconds = (target: string | null | undefined, now: number): number => {
  if (!target) return 0;
  const expiresAt = new Date(target).getTime();
  if (!Number.isFinite(expiresAt)) return 0;
  return Math.max(0, Math.floor((expiresAt - now) / 1000));
};

export const formatCountdown = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

export const formatCountdownShort = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

export const initialsOf = (name?: string): string => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const displayNameOfGame = (game?: {
  displayName?: string;
  name?: string;
  otherName?: string;
}): string => game?.displayName || game?.name || game?.otherName || '';
