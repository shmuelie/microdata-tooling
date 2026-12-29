---
title: Reading and Parsing Microdata
description: Extract HTML Microdata from DOM trees using jsonify() and parse() in microdata-tooling.
---

# Reading and Parsing Microdata

`microdata-tooling` exposes two reading APIs depending on whether you want the raw WHATWG JSON model or normalized JavaScript objects.

## Spec-faithful extraction with `jsonify()`

`jsonify(nodes)` implements the WHATWG microdata JSON algorithm and returns a `MicroJson` object (`{ items: MicroJsonThing[] }`).

```ts
import { jsonify } from 'microdata-tooling';

const topLevelItems = document.querySelectorAll('[itemscope]:not([itemprop])');
const result = jsonify(topLevelItems);

for (const item of result.items) {
  console.log(item.type, item.id, item.properties);
}
```

Key behaviors:

- Resolves `itemscope`, `itemprop`, and `itemref` references.
- Sorts property elements into document tree order.
- Replaces circular item references with `"ERROR"` per the specification.
- Extracts element-specific values (`meta[content]`, media `src`, `a`/`area`/`link` `href`, `object[data]`, `data[value]`, `meter[value]`, `time[dateTime]`, or `textContent`).

## Simplified objects with `parse()`

`parse(element, options)` locates top-level microdata items under `element`, runs `jsonify()`, and normalizes each item into a `Thing` object:

- Single-valued properties are unwrapped from one-element arrays into scalar strings or nested `Thing` objects.
- Multi-valued properties remain arrays.
- `itemtype` becomes `"@type"` and `itemid` becomes `"identifier"`.

```ts
import { parse } from 'microdata-tooling';

const things = parse(document.body);
```

### Handling missing or multiple item types

By default, `parse()` throws `NoTypeError` when an item omits `itemtype` and `MultiTypeError` when an item declares multiple space-separated types. Pass `ParseOptions` to skip those items instead:

```ts
import { parse } from 'microdata-tooling';

const things = parse(document.body, {
  skipOnNoType: true,
  skipOnMultiType: true
});
```
