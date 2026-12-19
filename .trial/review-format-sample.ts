// Sample file for trying out the review format. Not used by the site. Safe to delete.

export function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds}`;
}

export function parseDuration(text: string): number {
  const [minutes, seconds] = text.split(":").map(Number);
  return (minutes * 60 + seconds) * 1000;
}
