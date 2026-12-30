import { clsx, type ClassValue } from 'clsx';

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

/** Dates stored as `YYYY-MM-DD` must not be shifted by the local timezone. */
function parseDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
}

export const formatDate = (value: string) => dateFormatter.format(parseDate(value));
export const formatShortDate = (value: string) => shortDateFormatter.format(parseDate(value));

export function daysUntil(value: string) {
  const target = parseDate(value);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function toDateInput(value: string | null | undefined) {
  return value ? value.slice(0, 10) : '';
}

export function ageFrom(birthDate: string) {
  const birth = parseDate(birthDate);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1;
  return age;
}
