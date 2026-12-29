---
title: Using with Node.js and JSDOM
description: Run microdata-tooling in Node.js by supplying a DOM tree from jsdom.
---

# Using with Node.js and JSDOM

`microdata-tooling` targets standard browser DOM APIs and ships with zero runtime dependencies. To parse or populate microdata in Node.js, construct a DOM tree with [`jsdom`](https://github.com/jsdom/jsdom) and pass the document's elements into `parse()`, `jsonify()`, or `apply()`.

## Parsing HTML in Node.js

Always provide a `url` option to `JSDOM` when your HTML contains relative `href` or `src` attributes so URL properties resolve according to the WHATWG microdata algorithm.

```ts
import { JSDOM } from 'jsdom';
import { parse } from 'microdata-tooling';

const dom = new JSDOM(
  `
  <article itemscope itemtype="https://schema.org/Article">
    <h1 itemprop="headline">Microdata in Node.js</h1>
    <a itemprop="url" href="/posts/microdata">Read article</a>
  </article>
  `,
  { url: 'https://example.com/' }
);

const items = parse(dom.window.document.body);
console.log(items);
```

## Loading from a file

```ts
import { JSDOM } from 'jsdom';
import { parse } from 'microdata-tooling';

const dom = await JSDOM.fromFile('./page.html', {
  url: 'https://example.com/'
});

const items = parse(dom.window.document.body);
```
