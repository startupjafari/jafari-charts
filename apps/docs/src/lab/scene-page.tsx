import type { LucideIcon } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import type { SceneId } from './catalog';
import { useT } from './i18n';
import { CardGrid, CardHeadingLevel } from '../ui/chart-card';
import { Field } from '../ui/field';
import { PageHeader } from '../ui/page-header';
import { SegmentedTabs } from '../ui/segmented-tabs';
import { ToggleSwitch } from '../ui/toggle-switch';
import { ANIMATION_SWITCH_ID, useLab } from './context';

/**
 * A scene's page: the title in the site header, then the scene's purpose, its toolbar (the
 * scene's own controls, and the entry-animations switch every scene shares), how to
 * interact, and the scene. Charts follow the site language and theme.
 */
export function ScenePage({
  scene,
  actions,
  hints,
  animationSwitch = true,
  children,
}: {
  scene: SceneId;
  actions?: ReactNode;
  hints?: ReactNode;
  /** `false` on a scene whose charts never animate (the speed test). */
  animationSwitch?: boolean;
  children: ReactNode;
}) {
  const info = useT().scenes[scene];
  const { animation } = useLab();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={info.title}
        lead={info.summary}
        titleId="scene-title"
        actions={
          actions ? (
            <>
              {actions}
              {animationSwitch ? <AnimationSwitch /> : null}
            </>
          ) : undefined
        }
      />
      {/* A scene without controls of its own keeps the switch at the end of its hints. */}
      {hints || (!actions && animationSwitch) ? (
        <Hints end={actions || !animationSwitch ? undefined : <AnimationSwitch compact />}>
          {hints}
        </Hints>
      ) : null}
      {/* The charts remount on the animation switch so entry animations replay (or stop);
          the toolbar and the scene's own settings stay as they are. */}
      <Fragment key={String(animation)}>{children}</Fragment>
    </div>
  );
}

/**
 * Entry animations, shared by every scene and kept in the address (`?animation=off`):
 * StudentHub's SettingRow, the setting's name and its switch, at the toolbar's end
 * (`compact`: in the hints strip, in its smaller type).
 */
function AnimationSwitch({ compact = false }: { compact?: boolean }) {
  const { animation, setAnimation } = useLab();
  const t = useT();
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2.5">
      <label
        htmlFor={ANIMATION_SWITCH_ID}
        className={compact ? 'text-xs font-medium text-foreground' : 'text-sm font-medium'}
      >
        {t.preview.animation}
      </label>
      <ToggleSwitch id={ANIMATION_SWITCH_ID} checked={animation} onChange={setAnimation} />
    </div>
  );
}

/** "How to use this page": short instructions, each with an icon; `end` closes the strip. */
function Hints({ end, children }: { end?: ReactNode; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-primary/[0.04] px-4 py-2.5 text-xs text-muted-foreground ring-1 ring-primary/10 dark:bg-primary/[0.07]">
      {children ? (
        <ul
          aria-label={t.a11y.hints}
          className="m-0 flex flex-wrap items-center gap-x-5 gap-y-2 p-0"
        >
          {children}
        </ul>
      ) : null}
      {end}
    </div>
  );
}

export function Hint({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5">
      <Icon className="size-3.5 shrink-0 text-primary" aria-hidden />
      <span className="flex flex-wrap items-center gap-1">{children}</span>
    </li>
  );
}

/** A titled group of chart cards inside a scene ("Showcase", "Edge cases"). */
export function SceneSection({
  title,
  description,
  count,
  children,
}: {
  title: string;
  description: string;
  count?: number;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-0.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {count !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t.sections.chartCount(count)}
          </span>
        )}
        <p className="basis-full text-xs text-muted-foreground">{description}</p>
      </div>
      <CardHeadingLevel.Provider value={3}>
        <CardGrid>{children}</CardGrid>
      </CardHeadingLevel.Provider>
    </div>
  );
}

export type CaseFilter = 'all' | 'showcase' | 'edge';

/** "Show: All · Showcase · Edge cases" for scenes that mix examples and stress fixtures. */
export function useCaseFilter() {
  const t = useT();
  const [filter, setFilter] = useState<CaseFilter>('all');
  const cases = (['all', 'showcase', 'edge'] as const).map((value) => ({
    value,
    label: t.filter[value],
  }));
  const control = (
    <Field label={t.filter.label} group inline>
      {() => (
        <SegmentedTabs
          items={cases}
          value={filter}
          onChange={setFilter}
          aria-label={t.filter.label}
        />
      )}
    </Field>
  );
  return [filter, control] as const;
}
