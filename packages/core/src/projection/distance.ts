import type { LabelDistance } from "../types.js";

/** What a label becomes at a distance from the viewer: a factor of its size on screen, and its opacity. */
export interface LabelDistanceFactors {
  scale: number;
  opacity: number;
}

const NEUTRAL: LabelDistanceFactors = Object.freeze({ scale: 1, opacity: 1 });

/**
 * The factors of a label at `distance` from the viewer, by its distance curve: 1 up to `near`, `scale` and `opacity`
 * from `far` on, and between the two along the logarithm of the distance, so that a label changes as much from 1 km to
 * 2 km as from 5 km to 10 km. Without a curve, a label keeps its size and its opacity.
 */
export const labelDistanceFactors = (curve: LabelDistance | undefined, distance: number): LabelDistanceFactors => {
  if (!curve || !(distance > curve.near)) return NEUTRAL;
  const t = distance >= curve.far ? 1 : Math.log(distance / curve.near) / Math.log(curve.far / curve.near);
  return { scale: 1 + ((curve.scale ?? 1) - 1) * t, opacity: 1 + ((curve.opacity ?? 1) - 1) * t };
};

/** Reads a distance curve. Throws when a property has the wrong type or is out of range. */
export const parseLabelDistance = (value: unknown, name = "distance"): LabelDistance => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object.`);
  const record = value as Record<string, unknown>;
  const finite = (item: unknown): item is number => typeof item === "number" && Number.isFinite(item);
  if (!finite(record.near) || record.near <= 0) throw new Error(`${name}.near must be a number greater than zero.`);
  if (!finite(record.far) || record.far <= record.near) throw new Error(`${name}.far must be a number greater than ${name}.near.`);
  const curve: LabelDistance = { near: record.near, far: record.far };
  if (record.scale !== undefined) {
    if (!finite(record.scale) || record.scale <= 0) throw new Error(`${name}.scale must be a number greater than zero.`);
    curve.scale = record.scale;
  }
  if (record.opacity !== undefined) {
    if (!finite(record.opacity) || record.opacity < 0 || record.opacity > 1) throw new Error(`${name}.opacity must be a number from 0 to 1.`);
    curve.opacity = record.opacity;
  }
  return curve;
};
