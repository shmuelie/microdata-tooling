---
title: Guides
description: Practical guides for parsing, extracting, and applying WHATWG HTML Microdata with microdata-tooling.
---

# Guides

`microdata-tooling` provides three core operations around the WHATWG HTML Microdata specification:

| Function | Direction | Output |
| --- | --- | --- |
| `jsonify()` | DOM to spec JSON model | `MicroJson` containing raw `MicroJsonThing` records |
| `parse()` | DOM to simplified objects | `Thing[]` with `@type`, optional `identifier`, and unwrapped values |
| `apply()` | `Thing` to DOM | Populates matching `itemprop` elements and `<template>` blocks |

## Available guides

- [Reading and Parsing Microdata](reading-and-parsing.md) — Choose between `jsonify()` and `parse()`, handle missing or multiple types, and understand element value extraction.
- [Applying Microdata to the DOM](applying-to-dom.md) — Populate HTML elements, array `<template>` elements, link/time/data formatters, and custom `typeHelpers`.
- [Using with Node.js and JSDOM](nodejs-jsdom.md) — Parse and populate HTML microdata outside a browser using `jsdom`.
