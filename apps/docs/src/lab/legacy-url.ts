import { isLang } from '../i18n/lang';

/**
 * The playground used to be a separate app addressed by query parameters
 * (`/?scene=gallery&lang=ru&animation=off`). Its scenes now live in the site at
 * `#/playground/<scene>`: an old address is rewritten in place before the router starts.
 * `lang` becomes the page language prefix; the scene settings (`locale`, `animation`,
 * `theme`, benchmark parameters) stay in the query, where the scenes read them.
 */
export function redirectLegacySceneUrl(): void {
  const url = new URL(location.href);
  const scene = url.searchParams.get('scene');
  if (!scene) return;
  const lang = url.searchParams.get('lang');
  url.searchParams.delete('scene');
  url.searchParams.delete('lang');
  const prefix = isLang(lang) && lang !== 'en' ? `/${lang}` : '';
  url.hash = `#${prefix}/playground/${scene.toLowerCase()}`;
  history.replaceState(history.state, '', url);
}
