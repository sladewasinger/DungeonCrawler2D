/** Pure Havenhold building window emissive schedule curves across 24h dayPhase [REQ-P14-36]. */
import type { LightScheduleId } from "@dc2d/content";

interface WindowSpan {
  readonly startHour: number;
  readonly endHour: number;
}

const SCHEDULE_HOURS: Readonly<Record<LightScheduleId, WindowSpan>> = {
  "tavern-dusk": { startHour: 17.5, endHour: 2.5 },
  "shop-evening": { startHour: 17.0, endHour: 21.5 },
  "residence-evening": { startHour: 18.0, endHour: 23.0 },
  "civic-late": { startHour: 17.5, endHour: 24.0 },
  "sump-allnight": { startHour: 16.5, endHour: 5.5 },
};

/** Converts engine dayPhase (`0 = sunrise ~06:00`, `0.25 = noon`, `0.5 = sunset ~18:00`, `0.75 = midnight`) to 0..24 hour. */
export function dayPhaseToHour(dayPhase: number): number {
  const wrapped = ((dayPhase % 1) + 1) % 1;
  return (wrapped * 24 + 6) % 24;
}

function inSpan(hour: number, span: WindowSpan): boolean {
  if (span.startHour < span.endHour) return hour >= span.startHour && hour < span.endHour;
  return hour >= span.startHour || hour < span.endHour;
}

/** Returns emissive alpha `[0..0.9]` for a building window group at the current `dayPhase`. */
export function computeWindowGlowAlpha(scheduleId: LightScheduleId, dayPhase: number): number {
  const hour = dayPhaseToHour(dayPhase);
  const span = SCHEDULE_HOURS[scheduleId];
  if (!inSpan(hour, span)) return 0;
  const distFromEnd = span.startHour < span.endHour
    ? Math.min(hour - span.startHour, span.endHour - hour)
    : hour >= span.startHour
      ? hour - span.startHour
      : span.endHour - hour;
  const ramp = Math.min(1, Math.max(0, distFromEnd / 0.75));
  return Number((ramp * 0.85).toFixed(3));
}
