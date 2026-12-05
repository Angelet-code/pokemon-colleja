/**
 * Builds the browser bundle of the vendored simulator, `dist/browser.js` (ESM, minified, not
 * versioned), from `src/browser/entry.ts`. Run by `npm run setup` after Showdown's own build
 * (ADR-0030). What makes the CommonJS build work in a browser:
 *
 *   - Dynamic `require(path)` calls (data, formats, texts) become `showdownRequire(path)`,
 *     answered from a table of statically bundled modules (`showdown:data-map`): the base
 *     data, its English texts, the formats and the Champions mod.
 *   - Static requires of other mods' random team generators go to that table too (never used).
 *   - `battle-stream` takes only `Streams` and `Utils` from `lib` (its index is Node-only).
 *   - `fs`, `path` and `util` are small shims (`crypto` too: browsers have their own); `fs.readdirSync` lists every mod name, because
 *     the formats check that their mods exist.
 *   - Class names are kept: the state serializer of the sandbox writes them (`[Pokemon:p1a]`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const PACKAGE = fileURLToPath(new URL('../', import.meta.url));
const SHOWDOWN_DIST = fileURLToPath(
  new URL('../../../vendor/pokemon-showdown/dist/', import.meta.url),
);
export const BROWSER_BUNDLE = join(PACKAGE, 'dist', 'browser.js');
/** Mods whose data goes into the bundle. */
const BUNDLED_MODS = ['champions'];

function jsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return name.endsWith('.js') && !statSync(path).isDirectory() ? [path] : [];
  });
}

function dataMap(): string {
  const files = [
    ...jsFiles(join(SHOWDOWN_DIST, 'data')),
    ...jsFiles(join(SHOWDOWN_DIST, 'data', 'text')),
    ...BUNDLED_MODS.flatMap((mod) => jsFiles(join(SHOWDOWN_DIST, 'data', 'mods', mod))),
    join(SHOWDOWN_DIST, 'config', 'formats.js'),
  ];
  const entries = files.map((file) => {
    const key = relative(SHOWDOWN_DIST, file).replace(/\\/g, '/').replace(/\.js$/, '');
    return `  ${JSON.stringify(key)}: () => require(${JSON.stringify(file.replace(/\\/g, '/'))}),`;
  });
  return `export const DATA_MODULES = {\n${entries.join('\n')}\n};\n`;
}

const browserPlugin: esbuild.Plugin = {
  name: 'showdown-browser',
  setup(build) {
    const shims = join(PACKAGE, 'src', 'browser', 'node-shims.ts');
    build.onResolve({ filter: /^showdown:data-map$/ }, () => ({
      path: 'data-map',
      namespace: 'showdown',
    }));
    build.onLoad({ filter: /.*/, namespace: 'showdown' }, () => ({
      contents: dataMap(),
      loader: 'js',
      resolveDir: PACKAGE,
    }));
    build.onResolve({ filter: /^(node:)?(fs|path|util|crypto)$/ }, () => ({ path: shims }));
    build.onResolve({ filter: /^\.\.\/lib$/ }, (args) =>
      args.importer.includes('battle-stream')
        ? { path: join(PACKAGE, 'src', 'browser', 'lib.ts') }
        : undefined,
    );
    build.onLoad(
      { filter: /pokemon-showdown[\\/]dist[\\/](sim|lib)[\\/][^\\/]+\.js$/ },
      (args) => ({
        contents: readFileSync(args.path, 'utf8')
          .replace(/\brequire\.resolve\(/g, 'globalThis.showdownRequire.resolve(')
          .replace(/(?<![.\w])require\((?!["'])/g, 'globalThis.showdownRequire(')
          .replace(
            /(?<![.\w])require\((?="\.\.\/data\/(mods|random-battles)\/)/g,
            'globalThis.showdownRequire(',
          ),
        loader: 'js',
      }),
    );
  },
};

export async function buildBrowserBundle(): Promise<void> {
  await esbuild.build({
    entryPoints: [join(PACKAGE, 'src', 'browser', 'entry.ts')],
    outfile: BROWSER_BUNDLE,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    keepNames: true,
    legalComments: 'none',
    define: {
      __dirname: '"/sim"',
      __SHOWDOWN_MODS__: JSON.stringify(readdirSync(join(SHOWDOWN_DIST, 'data', 'mods'))),
      'process.env.NODE_ENV': '"production"',
    },
    plugins: [browserPlugin],
    logLevel: 'warning',
    // Showdown's own data repeats some keys (the last one wins, as in Node): not ours to fix.
    logOverride: { 'duplicate-object-key': 'silent' },
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildBrowserBundle();
  console.log(`[showdown] ${relative(process.cwd(), BROWSER_BUNDLE)}`);
}
