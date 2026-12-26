# Copilot Instructions

`microdata-tooling` is a zero-dependency TypeScript ESM library for reading and applying [WHATWG HTML Microdata](https://html.spec.whatwg.org/multipage/microdata.html) on DOM trees. It targets browsers out of the box; Node.js usage requires a DOM implementation such as `jsdom`.

## Commands

This repository enforces `pnpm` via the `preinstall` script (`npx -y only-allow pnpm`).

```powershell
# Install dependencies
pnpm install

# Full build: clean -> TypeScript compile -> rewrite imports & Terser minify
pnpm run build

# Run individual Gulp tasks
pnpm exec gulp ts-build   # Compile src/*.ts to dist/*.js, .js.map, .d.ts
pnpm exec gulp minify     # Rewrite local imports to unpkg URLs and emit dist/*.min.js
pnpm exec gulp docs       # Regenerate TypeDoc HTML in docs/ from src/index.ts

# Run all tests (requires dist/index.js to be built first)
pnpm test

# Run a single test or matching subset (Mocha TDD UI)
pnpm exec mocha --grep "parse"
pnpm exec mocha --grep "jsonify"
pnpm exec mocha --grep "apply"
```

There is no separate linter configured; strict compiler checks (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `strictNullChecks`) are enforced during `pnpm run build` via `tsconfig.json`.

## Architecture

The library is organized as a pipeline around the HTML Microdata spec and exported through `src/index.ts` (package entry: `dist/index.min.js`, types: `dist/index.d.ts`):

- **Spec-faithful extraction (`src/jsonify.ts`)**: `jsonify(nodes)` implements the WHATWG microdata JSON algorithm, returning an object model (`MicroJson` / `MicroJsonThing`) instead of a JSON string. It resolves `itemscope`, `itemprop`, and `itemref`, sorts property elements into document tree order via `compareOrder` (`src/sort-nodes.ts`), replaces circular item references with `"ERROR"`, and reads element-specific attributes (`meta[content]`, media `src`, `a`/`area`/`link` `href`, `object[data]`, `data[value]`, `meter[value]`, `time[dateTime]`, or `textContent`).
- **Simplified parsing (`src/parse.ts`)**: `parse(element, options)` layers on top of `jsonify()`. It locates top-level items (`itemscope` + `itemtype` without `itemprop`) and normalizes each `MicroJsonThing` into a `Thing` (`src/schema-simple.ts`) with `"@type"`, optional `"identifier"` (from `itemid`), unwrapped single-value properties, and array-valued multi-item properties. Items missing a type or declaring multiple types throw `NoTypeError` / `MultiTypeError` (`src/errors.ts`) unless `skipOnNoType` or `skipOnMultiType` is enabled.
- **DOM application (`src/apply.ts`)**: `apply(data, element, options)` performs the reverse transformation, writing a `Thing` back onto a DOM tree by matching non-`@`-prefixed property keys to `*[itemprop=<key>]` descendants.
  - Array properties look up `<template data-type="<@type>">` (or `<template data-type="Text">` for strings) inside the property element, clone `tmpl.content.firstElementChild`, recurse `apply()`, and append the clone.
  - `ApplyOptions` supports `linkFormatter`, `timeFormatter`, `dataFormatter` (each receiving `element.dataset`), and `typeHelpers` keyed by `"@type"` (returning `true` to handle the element exclusively, or `false` to fall through to default property traversal).
- **Internal utilities (`src/utils.ts`, `src/sort-nodes.ts`)**: Shared DOM/type helpers (`isElement`, `isArray`, `pushMany`, `compareOrder`) marked `@internal` so `stripInternal: true` omits them from `.d.ts` output and TypeDoc excludes them.

## Key Conventions

- **Flat `src/` layout and explicit `.js` import specifiers**: Keep all TypeScript source files directly under `src/` and always import sibling modules with `.js` extensions (e.g., `import { Thing } from './schema-simple.js'`). Both `tsconfig.json` (`"include": ["src/*.ts"]`) and `gulpfile.js` (`fsa.readdir("src/")` building `importMappings["./" + name + ".js"]`) depend on this layout.
- **CDN import rewriting on minify**: `gulpfile.js`'s `minify` task rewrites `./<module>.js` imports to `https://unpkg.com/microdata-tooling@<package.json version>/dist/<module>.min.js`. `.npmignore` publishes only `dist/*.min.js`, `dist/*.min.js.map`, and `dist/*.d.ts`. After changing `package.json`'s `version`, rebuild (`pnpm run build`) and regenerate `docs/` (`pnpm exec gulp docs`).
- **Build artifacts vs. committed docs**: `dist/` is gitignored; `docs/` is committed and generated from TSDoc comments starting at `src/index.ts`. Mark non-public exports with `@internal` to keep them out of published types and `docs/`.
- **Keep element-value handling symmetric**: `getElementValue()` in `src/jsonify.ts` and `applyAsString()` in `src/apply.ts` mirror each other for HTML microdata value elements (`meta`, media elements, `a`/`area`/`link`, `object`, `data`, `meter`, `time`, and text fallback). Update both when changing element extraction or assignment rules.
- **Browser-first DOM code & JSDOM tests**: Avoid Node-only APIs in `src/`. Tests in `test/index.js` use Mocha's `tdd` interface (`suite`/`test`, configured in `.mocharc.json`), import from `../dist/index.js` (so build before testing), and load HTML fixtures via `JSDOM.fromFile` with an explicit `url` so relative `href`/`src` attributes resolve.
- **Existing `apply` test side effect**: The `apply` test in `test/index.js` currently writes `dom.serialize()` back to `test/applyExpected.htm` rather than asserting against it—check `git diff test/applyExpected.htm` after running `pnpm test`.
