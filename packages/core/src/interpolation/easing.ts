/** Maps progress `t` in 0–1 to eased progress (0 at 0, 1 at 1). */
export type EasingFunction = (t: number) => number;

/** No easing. */
export const linear: EasingFunction = (t) => t;
/** Quadratic ease-out. */
export const quadOut: EasingFunction = (t) => t * (2 - t);
/** Cubic ease-out: the default for transitions. */
export const cubicOut: EasingFunction = (t) => 1 - (1 - t) ** 3;
/** Cubic ease-in-out. */
export const cubicInOut: EasingFunction = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
/** Exponential ease-out. */
export const expoOut: EasingFunction = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
/** Gentle overshoot, used sparingly (e.g. radial progress). */
export const backOut: EasingFunction = (t) => {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

/** The built-in easings by name. */
export const EASINGS = { linear, quadOut, cubicOut, cubicInOut, expoOut, backOut } as const;
/** Name of a built-in easing. */
export type EasingName = keyof typeof EASINGS;

/** An easing function from a name or a function (default `cubicOut`). */
export function resolveEasing(easing: EasingName | EasingFunction | undefined): EasingFunction {
  if (typeof easing === 'function') return easing;
  return EASINGS[easing ?? 'cubicOut'] ?? cubicOut;
}
