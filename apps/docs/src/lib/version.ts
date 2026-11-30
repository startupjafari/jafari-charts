import charts from '../../../../packages/charts/package.json';

/**
 * The library version the site documents: `@startupjafari/charts`'s own, so a release
 * (one shared version for every package) updates the sidebar, footer, home page and
 * status notes without touching the site.
 */
export const VERSION: string = charts.version;
