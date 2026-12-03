import type { CSSProperties } from 'react';

/**
 * Back button and breadcrumb trail of a drill-down (treemap levels, `DrillDown`): every
 * name but the last is a button that goes to that level; the last is the current one.
 */
export function Breadcrumbs(props: {
  /** Accessible name of the navigation. */
  label: string;
  /** Names from the top level down to the current one. */
  names: readonly string[];
  backLabel: string;
  /** Hide the back button (at the top level). */
  back?: boolean;
  onBack: () => void;
  /** Called with the index of the name clicked. */
  onSelect: (index: number) => void;
  style?: CSSProperties;
}) {
  const { names } = props;
  return (
    <nav
      aria-label={props.label}
      style={{
        // Explicit resets: host pages often style <nav>, <ol> and <button> globally.
        margin: 0,
        padding: 0,
        border: 0,
        background: 'none',
        boxSizing: 'border-box',
        display: 'flex',
        flexWrap: 'nowrap',
        alignItems: 'center',
        gap: 10,
        fontSize: 12,
        color: 'var(--jc-text-secondary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        ...props.style,
      }}
    >
      {props.back === false ? null : (
        <button type="button" className="jc-button" onClick={props.onBack}>
          <span aria-hidden="true">←</span> {props.backLabel}
        </button>
      )}
      <ol
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
          margin: 0,
          padding: 0,
          listStyle: 'none',
          overflow: 'hidden',
        }}
      >
        {names.map((name, i) => (
          <li
            key={`${i}:${name}`}
            style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}
          >
            {i > 0 ? <span aria-hidden="true">›</span> : null}
            {i === names.length - 1 ? (
              <span
                aria-current="location"
                style={{
                  color: 'var(--jc-text)',
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {name}
              </span>
            ) : (
              <button
                type="button"
                className="jc-legend-item"
                style={{ margin: 0 }}
                onClick={() => props.onSelect(i)}
              >
                {name}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
