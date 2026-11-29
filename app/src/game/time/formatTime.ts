/** A time of day as a 12-hour clock, such as 6:42 PM. */
export function formatTime(secondsOfDay: number): string {
  const minutes = Math.floor(secondsOfDay / 60) % (24 * 60);
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
