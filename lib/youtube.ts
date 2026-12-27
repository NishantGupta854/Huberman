export const clipUrl = (youtubeId: string, startSeconds: number) =>
  `https://www.youtube.com/watch?v=${youtubeId}&t=${startSeconds}s`;

export function formatTimestamp(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
