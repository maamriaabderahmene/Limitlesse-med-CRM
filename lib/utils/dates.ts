import { format, formatDistanceToNow, differenceInMinutes, differenceInHours, parseISO } from 'date-fns';

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM dd, yyyy');
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM dd, yyyy HH:mm');
}

export function formatTimeAgo(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatTimer(startDate: Date | string): string {
  const d = typeof startDate === 'string' ? parseISO(startDate) : startDate;
  const totalMinutes = differenceInMinutes(new Date(), d);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function minutesSince(date: Date | string): number {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return differenceInMinutes(new Date(), d);
}

export function hoursSince(date: Date | string): number {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return differenceInHours(new Date(), d);
}
