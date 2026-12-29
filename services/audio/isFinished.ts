const END_MARGIN_S = 3;

/**
 * Whether an episode that stopped at `position` was heard to the end.
 * `duration` is the audio's real length; the feed's figure is often wrong or missing.
 */
export function isFinished(position: number, duration: number | undefined) {
  return !!duration && duration > 0 && position >= duration - END_MARGIN_S;
}
