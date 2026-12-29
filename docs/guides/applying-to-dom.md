---
title: Applying Microdata to the DOM
description: Write structured Thing objects back onto HTML DOM trees using apply(), templates, formatters, and typeHelpers.
---

# Applying Microdata to the DOM

`apply(data, element, options)` writes a `Thing` object back onto a DOM tree by matching non-`@`-prefixed property names to descendant elements with a matching `itemprop` attribute.

## Element value assignment

`apply()` mirrors microdata extraction rules when writing string values:

| HTML element | Target property |
| --- | --- |
| `<meta>` | `element.content` |
| `<img>`, `<audio>`, `<embed>`, `<iframe>`, `<source>`, `<track>`, `<video>` | `element.src` |
| `<a>`, `<area>`, `<link>` | `element.href` |
| `<object>` | `element.data` |
| `<data>` | `element.value` |
| `<meter>` | `element.value` (parsed with `parseFloat`) |
| `<time>` | `element.dateTime` |
| All other elements | `element.textContent` |

## Rendering arrays with `<template>`

When a property value is an array, `apply()` looks inside the matching `itemprop` element for a `<template data-type="...">` matching each item's `"@type"` (or `data-type="Text"` for plain strings), clones `template.content.firstElementChild`, applies the item recursively, and appends the clone:

```html
<section itemscope itemtype="https://schema.org/Person">
  <h2 itemprop="name"></h2>
  <ul itemprop="knowsAbout">
    <template data-type="Text">
      <li></li>
    </template>
  </ul>
</section>
```

```ts
import { apply } from 'microdata-tooling';

apply(
  {
    '@type': 'https://schema.org/Person',
    name: 'Ada Lovelace',
    knowsAbout: ['Mathematics', 'Analytical Engine']
  },
  document.querySelector('section')!
);
```

## Custom formatters and `typeHelpers`

Use `ApplyOptions` to customize display text for `<a>`, `<time>`, and `<data>` elements or override rendering for specific `"@type"` values:

```ts
import { apply } from 'microdata-tooling';

apply(data, root, {
  linkFormatter: (href, dataset) => dataset.label ?? href,
  timeFormatter: (iso) => new Date(iso).toLocaleDateString('en-US'),
  dataFormatter: (value, dataset) => `${value} ${dataset.unit ?? ''}`.trim(),
  typeHelpers: {
    'https://schema.org/PostalAddress': (address, el) => {
      el.textContent = `${address.addressLocality}, ${address.addressRegion}`;
      return true; // Skip default property traversal
    }
  }
});
```

Returning `false` from a `typeHelpers` callback lets `apply()` continue with its default property traversal after your handler runs.
