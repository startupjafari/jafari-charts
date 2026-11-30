import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useMemo,
  useState,
  type ComponentType,
  type LazyExoticComponent,
} from 'react';
import { PageHeader } from '../ui/page-header';
import type { SceneId } from './catalog';
import {
  ANIMATION_SWITCH_ID,
  LabContext,
  readParam,
  replaceParams,
  type LabState,
} from './context';
import { useT } from './i18n';

// Every file in ./scenes is a scene: `/playground/<file name in lower case>`. Scenes load
// on demand, so the rest of the site does not carry their code.
const loaders = import.meta.glob<Record<string, ComponentType>>('./scenes/*.tsx');
const scenes = new Map<string, LazyExoticComponent<ComponentType>>();
for (const [path, load] of Object.entries(loaders)) {
  const name = path.replace(/^.*\/(.*)\.tsx$/, '$1');
  scenes.set(
    name.toLowerCase(),
    lazy(async () => {
      const mod = await load();
      const component = mod[name] ?? Object.values(mod).find((v) => typeof v === 'function');
      if (!component) throw new Error(`No component in ${path}`);
      return { default: component };
    }),
  );
}

/** While a scene's code loads: its header band and an empty grid of the same rhythm. */
function SceneLoading({ scene }: { scene: SceneId }) {
  const info = useT().scenes[scene];
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <PageHeader title={info.title} lead={info.summary} titleId="scene-title" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-72 animate-pulse rounded-xl bg-muted ring-1 ring-foreground/5"
          />
        ))}
      </div>
    </div>
  );
}

/**
 * One playground scene inside the site. The animation setting lives in the query string
 * (`?animation=off`), next to the hash route, so the e2e suites and the benchmarks open a
 * scene in a known state and the setting survives moving between scenes. Language (the
 * charts' number and date formats included) and colour theme are the site's own.
 */
export function LabScene({ scene }: { scene: SceneId }) {
  const [animation, setAnimationState] = useState(() => readParam('animation') !== 'off');

  const setAnimation = useCallback((on: boolean) => {
    replaceParams({ animation: on ? null : 'off' });
    setAnimationState(on);
    // The scene's charts remount; keep the keyboard on the switch whatever happens around it.
    requestAnimationFrame(() => document.getElementById(ANIMATION_SWITCH_ID)?.focus());
  }, []);

  const state = useMemo<LabState>(
    () => ({ scene, animation, setAnimation }),
    [scene, animation, setAnimation],
  );

  const Scene = scenes.get(scene);
  if (!Scene) return null;
  return (
    <LabContext.Provider value={state}>
      <Suspense fallback={<SceneLoading scene={scene} />}>
        {createElement(Scene, { key: scene })}
      </Suspense>
    </LabContext.Provider>
  );
}
