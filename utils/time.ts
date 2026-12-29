/** 1:02:03, or 02:03 under an hour. */
export function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return `${h > 0 ? `${h}:` : ""}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** "1 hr 5 min", or "" when the length isn't known. */
export function formatLength(seconds: number) {
  if (seconds <= 0) return "";
  const minutes = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(minutes / 60);
  return [h && `${h} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ");
}

export function formatDate(time: number | null) {
  if (!time) return "";
  const date = new Date(time);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
}
