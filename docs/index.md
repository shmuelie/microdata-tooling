---
_layout: landing
title: microdata-tooling
description: Zero-dependency TypeScript ESM library for reading, parsing, and applying WHATWG HTML Microdata on DOM trees.
---

# microdata-tooling

Zero-dependency TypeScript ESM library for reading, parsing, and applying [WHATWG HTML Microdata](https://html.spec.whatwg.org/multipage/microdata.html) directly on DOM trees. Works out of the box in browsers and supports Node.js with DOM implementations such as `jsdom`.

## Highlights

- **Spec-faithful extraction:** `jsonify()` implements the WHATWG microdata JSON algorithm with `itemref` resolution, document-order sorting, and cycle protection.
- **Simplified typed objects:** `parse()` turns top-level microdata items into clean `Thing` objects with `@type`, optional `identifier`, and single-value property unwrapping.
- **Reverse DOM binding:** `apply()` writes structured `Thing` data back onto HTML templates using `itemprop`, `<template data-type="...">`, custom formatters, and `typeHelpers`.
- **Zero runtime dependencies:** Ships as native ES2020 modules with full TypeScript type definitions.

## Installation

```bash
npm install microdata-tooling
```

```bash
pnpm add microdata-tooling
```

## Quick start

```ts
import { parse, apply } from 'microdata-tooling';

const root = document.querySelector<HTMLElement>('#profile')!;

// Parse microdata items from the DOM into Thing objects
const items = parse(root);
console.log(items[0]);
// { "@type": "https://schema.org/Person", name: "Ada Lovelace" }

// Apply updated structured data back onto a matching DOM tree
apply(
  {
    '@type': 'https://schema.org/Person',
    name: 'Grace Hopper'
  },
  root
);
```

## Documentation

- [Guides Overview](guides/index.md) — Walkthroughs for parsing, `jsonify()`, DOM application, and Node.js usage.
- [Reading and Parsing Microdata](guides/reading-and-parsing.md) — Using `jsonify()` and `parse()` with `ParseOptions`.
- [Applying Microdata to the DOM](guides/applying-to-dom.md) — Binding `Thing` objects back to HTML with templates, formatters, and `typeHelpers`.
- [Using with Node.js and JSDOM](guides/nodejs-jsdom.md) — Running `microdata-tooling` on server-side HTML documents.
- [API Reference](api/index.md) — Generated TypeScript API documentation.
