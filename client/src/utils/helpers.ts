import { AxiosError } from 'axios';
import { ApiError } from '../types';

/**
 * Extracts a human-readable message from an Axios error.
 * Prefers the backend's structured error.message over generic messages.
 */
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as ApiError | undefined;
    if (data?.error?.message) return data.error.message;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred.';
}

/**
 * Formats a YYYY-MM-DD date string for display (e.g. "Aug 24, 2026").
 * Uses the browser's locale formatting for readability.
 */
export function formatLocalDate(localDate: string): string {
  // Parse in UTC to avoid off-by-one from local timezone conversion
  const [year, month, day] = localDate.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Returns a list of IANA timezone names for the timezone selector.
 * Uses Intl.supportedValuesOf if available, with a curated fallback.
 */
export function getTimezoneOptions(): string[] {
  try {
    // Intl.supportedValuesOf is available in modern browsers/Node 18+
    const zones = (Intl as unknown as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf('timeZone');
    return zones;
  } catch {
    // Fallback for browsers that don't support supportedValuesOf
    return [
      'UTC',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'America/Anchorage',
      'America/Honolulu',
      'America/Sao_Paulo',
      'America/Argentina/Buenos_Aires',
      'Europe/London',
      'Europe/Paris',
      'Europe/Berlin',
      'Europe/Moscow',
      'Africa/Cairo',
      'Africa/Lagos',
      'Asia/Dubai',
      'Asia/Kolkata',
      'Asia/Dhaka',
      'Asia/Bangkok',
      'Asia/Shanghai',
      'Asia/Tokyo',
      'Asia/Seoul',
      'Asia/Singapore',
      'Australia/Perth',
      'Australia/Sydney',
      'Pacific/Auckland',
    ];
  }
}

/**
 * Detects the browser's current timezone using Intl API.
 * Used to pre-select a sensible default in the Register form.
 * The user must explicitly confirm or change this value.
 */
export function detectBrowserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
