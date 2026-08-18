export function formatChatTime(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return date.toLocaleDateString('fr-DZ', { day: '2-digit', month: '2-digit' });
}
