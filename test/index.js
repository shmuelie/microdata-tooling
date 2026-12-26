import assert from 'assert'
import JSDOM from 'jsdom'
import { apply, jsonify, MultiTypeError, NoTypeError, parse } from '../dist/index.js'
import { compareOrder } from '../dist/sort-nodes.js'
import fs from 'fs/promises'

function fromHtml(html) {
    return new JSDOM.JSDOM(html, {
        url: "https://blog.example.com/progress-report"
    });
}

async function getDocument(path) {
    const dom = await getDOM(path);
    return dom.window.document;
}

async function getDOM(path) {
    return await JSDOM.JSDOM.fromFile(path, {
        url: "https://blog.example.com/progress-report"
    });
}

async function parseJsonFile(path) {
    const buffer = await fs.readFile(path);
    return JSON.parse(buffer.toString());
}

suite("microdata-tooling", function () {
    test("jsonify", async function () {
        const document = await getDocument("test/jsonify.htm");
        const actual = jsonify(Array.from(document.body.children));
        const expected = await parseJsonFile("test/jsonify.json");
        assert.deepStrictEqual(actual, expected);
    });

    test("parse", async function () {
        const document = await getDocument("test/jsonify.htm");
        const actual = parse(document.getElementsByTagName("html")[0]);
        const expected = await parseJsonFile("test/parse.json");
        assert.deepStrictEqual(actual, expected);
    });

    test("apply", async function () {
        const dom = await getDOM("test/apply.htm");
        const data = await parseJsonFile("test/apply.json");
        apply(data, dom.window.document.body);
        const expected = await getDOM("test/applyExpected.htm");
        assert.strictEqual(dom.serialize(), expected.serialize());
    });

    test("compareOrder throws Error for disconnected nodes", function () {
        const doc = fromHtml("<div></div>").window.document;
        const a = doc.createElement("span");
        const b = doc.createElement("span");
        assert.throws(() => compareOrder(a, b), Error);
    });

    test("jsonify resolves external itemref and non-CSS-identifier IDs", function () {
        const doc = fromHtml(`<!DOCTYPE html>
            <span id="123" itemprop="name">Alice</span>
            <span id="a:b.c" itemprop="jobTitle">Engineer</span>
            <div itemscope itemtype="https://schema.org/Person" itemref="  123\t\na:b.c  "></div>
        `).window.document;
        const item = doc.querySelector("div");
        assert.deepStrictEqual(jsonify([item]), {
            items: [{
                type: ["https://schema.org/Person"],
                properties: {
                    name: ["Alice"],
                    jobTitle: ["Engineer"]
                }
            }]
        });
    });

    test("jsonify splits multi-token itemprop, itemtype whitespace, and handles Object.prototype names", function () {
        const doc = fromHtml(`<!DOCTYPE html>
            <div itemscope itemtype="  https://schema.org/Thing \t https://schema.org/CreativeWork  ">
                <span itemprop="name  alternateName\nname">Title</span>
                <span itemprop="toString constructor">proto-safe</span>
            </div>
        `).window.document;
        const item = doc.querySelector("div");
        assert.deepStrictEqual(jsonify([item]), {
            items: [{
                type: ["https://schema.org/Thing", "https://schema.org/CreativeWork"],
                properties: {
                    name: ["Title"],
                    alternateName: ["Title"],
                    toString: ["proto-safe"],
                    constructor: ["proto-safe"]
                }
            }]
        });
    });

    test("jsonify allows DAG itemref reuse while reporting true cycles as ERROR", function () {
        const doc = fromHtml(`<!DOCTYPE html>
            <div id="shared" itemprop="author" itemscope itemtype="https://schema.org/Person">
                <span itemprop="name">Ada</span>
            </div>
            <div id="root" itemscope itemtype="https://schema.org/Blog">
                <div itemprop="post" itemscope itemtype="https://schema.org/BlogPosting" itemref="shared"></div>
                <div itemprop="post" itemscope itemtype="https://schema.org/BlogPosting" itemref="shared"></div>
            </div>
            <div id="cycle" itemscope itemtype="https://schema.org/Thing">
                <div id="cycle-b" itemprop="next" itemscope itemtype="https://schema.org/Thing" itemref="cycle-c"></div>
            </div>
            <div id="cycle-c">
                <div itemprop="back" itemscope itemtype="https://schema.org/Thing" itemref="cycle-b"></div>
            </div>
        `).window.document;
        assert.deepStrictEqual(jsonify([doc.getElementById("root")]), {
            items: [{
                type: ["https://schema.org/Blog"],
                properties: {
                    post: [
                        {
                            type: ["https://schema.org/BlogPosting"],
                            properties: {
                                author: [{ type: ["https://schema.org/Person"], properties: { name: ["Ada"] } }]
                            }
                        },
                        {
                            type: ["https://schema.org/BlogPosting"],
                            properties: {
                                author: [{ type: ["https://schema.org/Person"], properties: { name: ["Ada"] } }]
                            }
                        }
                    ]
                }
            }]
        });
        const cycleResult = jsonify([doc.getElementById("cycle")]);
        assert.strictEqual(cycleResult.items[0].properties.next[0].properties.back[0].properties.next[0], "ERROR");
    });

    test("jsonify follows WHATWG value rules for <time>, <meter>, and <data>", function () {
        const doc = fromHtml(`<!DOCTYPE html>
            <div itemscope itemtype="https://schema.org/Thing">
                <time itemprop="tWithAttr" datetime="2020-01-01">Jan 1</time>
                <time itemprop="tWithoutAttr">2020-01-02</time>
                <meter itemprop="mWithAttr" value="0.75" min="0" max="1">75%</meter>
                <meter itemprop="mWithoutAttr">none</meter>
                <data itemprop="dWithAttr" value="42">forty-two</data>
                <data itemprop="dWithoutAttr">empty</data>
            </div>
        `).window.document;
        assert.deepStrictEqual(jsonify([doc.querySelector("div")]), {
            items: [{
                type: ["https://schema.org/Thing"],
                properties: {
                    tWithAttr: ["2020-01-01"],
                    tWithoutAttr: ["2020-01-02"],
                    mWithAttr: ["0.75"],
                    mWithoutAttr: [""],
                    dWithAttr: ["42"],
                    dWithoutAttr: [""]
                }
            }]
        });
    });

    test("parse preserves document order and finds nested independent top-level items", function () {
        const doc = fromHtml(`<!DOCTYPE html>
            <article itemscope itemtype="https://schema.org/Article">
                <span itemprop="headline">First</span>
                <aside itemscope itemtype="https://schema.org/Organization">
                    <span itemprop="name">Nested Top-Level</span>
                </aside>
            </article>
            <article itemscope itemtype="https://schema.org/Article">
                <span itemprop="headline">Second</span>
            </article>
        `).window.document;
        assert.deepStrictEqual(parse(doc.body), [
            { "@type": "https://schema.org/Article", headline: "First" },
            { "@type": "https://schema.org/Organization", name: "Nested Top-Level" },
            { "@type": "https://schema.org/Article", headline: "Second" }
        ]);
    });

    test("parse enforces NoTypeError/MultiTypeError for top-level items and omits skipped single-value properties", function () {
        const noTypeDoc = fromHtml(`<!DOCTYPE html>
            <div itemscope><span itemprop="name">Typeless</span></div>
        `).window.document;
        assert.throws(() => parse(noTypeDoc.body), NoTypeError);
        assert.deepStrictEqual(parse(noTypeDoc.body, { skipOnNoType: true }), []);

        const multiTypeDoc = fromHtml(`<!DOCTYPE html>
            <div itemscope itemtype="https://schema.org/Thing https://schema.org/CreativeWork"></div>
        `).window.document;
        assert.throws(() => parse(multiTypeDoc.body), MultiTypeError);
        assert.deepStrictEqual(parse(multiTypeDoc.body, { skipOnMultiType: true }), []);

        const nestedSkipDoc = fromHtml(`<!DOCTYPE html>
            <div itemscope itemtype="https://schema.org/Person">
                <span itemprop="name">Alice</span>
                <span itemprop="address" itemscope><span itemprop="streetAddress">123 Main</span></span>
            </div>
        `).window.document;
        const parsed = parse(nestedSkipDoc.body, { skipOnNoType: true });
        assert.deepStrictEqual(parsed, [{ "@type": "https://schema.org/Person", name: "Alice" }]);
        assert.strictEqual("address" in parsed[0], false);
    });
})