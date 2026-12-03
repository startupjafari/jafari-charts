/** A pair of numbers `[min, max]` (or `[start, end]` for ranges). */
export type Extent = readonly [number, number];

/** A position in pixels. */
export interface Point {
  x: number;
  y: number;
}

/** A size in pixels. */
export interface Size {
  width: number;
  height: number;
}

/** A rectangle in pixels: top-left corner and size. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Space around a plot, px. */
export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Any value that can appear on a continuous or categorical axis. */
export type AxisValue = number | string | Date;

/** Raw values the data layer accepts for numeric fields. Invalid ones become gaps. */
export type RawNumeric = number | string | bigint | Date | null | undefined;

/** Keys of `T` whose values are assignable to `V` (ignoring null/undefined). */
export type KeysMatching<T, V> = {
  [K in keyof T]-?: NonNullable<T[K]> extends V ? K : never;
}[keyof T] &
  string;

/** Keys of `T` that hold numbers (optionally nullable). */
export type NumericKey<T> = KeysMatching<T, number>;

/** Keys of `T` usable as the x / category dimension. */
export type DimensionKey<T> = KeysMatching<T, AxisValue>;

/** Direction of bars and similar marks. */
export type Orientation = 'vertical' | 'horizontal';

/** A locale tag: the built-in `en`, `ru`, `kk`, or any BCP 47 tag. */
export type Locale = 'en' | 'ru' | 'kk' | (string & {});
