import {isElement, pushMany, splitTokens} from './utils.js'
import {compareOrder} from './sort-nodes.js'

export interface MicroJson {
    items: MicroJsonThing[];
}

export interface MicroJsonThing {
    type?: string[];
    id?: string;
    properties: {
        [k: string]: (MicroJsonThing | string)[];
    };
}

/**
 * Read micro data from a HTML element tree as specified in the standard.
 *
 * @remarks
 *
 * Unlike with the spec, the returned value is an object model, not a JSON string.
 *
 * @param nodes - The elements to extract from.
 * @returns Extracted micro data.
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html#json}
 */
export function jsonify(nodes: Element[]): MicroJson {
    const result: MicroJson = {
        items: []
    };
    for (const node of nodes) {
        if (!node.hasAttribute("itemprop")) {
            result.items.push(getTheObject(node));
        }
    }
    return result;
}

/**
 *
 * @param item
 * @param memory
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html#get-the-object}
 */
function getTheObject(item: Element, memory: Element[] = []): MicroJsonThing {
    const result: MicroJsonThing = {
        properties: {}
    };
    const nextMemory = [...memory, item];
    const types = splitTokens(item.getAttribute("itemtype"));
    if (types.length > 0) {
        result.type = types;
    }
    if (item.hasAttribute("itemid")) {
        result.id = item.getAttribute("itemid") as string;
    }
    for (const element of thePropertiesOfAnItem(item)) {
        const names = splitTokens(element.getAttribute("itemprop"));
        if (names.length === 0) {
            continue;
        }
        let value: string | Element | MicroJsonThing = getElementValue(element);
        if (typeof value !== "string") {
            if (nextMemory.indexOf(value) !== -1) {
                value = "ERROR";
            } else {
                value = getTheObject(value, nextMemory);
            }
        }
        for (const name of names) {
            if (!Object.prototype.hasOwnProperty.call(result.properties, name)) {
                result.properties[name] = [];
            }
            result.properties[name].push(value);
        }
    }
    return result;
}

function findElementById(root: Element, id: string): Element | null {
    const rootNode = root.getRootNode();
    if (typeof (rootNode as Document).getElementById === "function") {
        return (rootNode as Document).getElementById(id);
    }
    const stack: Element[] = [];
    if (rootNode.nodeType === 1) {
        stack.push(rootNode as Element);
    } else if ("children" in rootNode) {
        const children = (rootNode as ParentNode).children;
        for (let i = children.length - 1; i >= 0; i--) {
            stack.push(children[i]);
        }
    }
    while (stack.length > 0) {
        const current = stack.pop() as Element;
        if (current.id === id) {
            return current;
        }
        for (let i = current.children.length - 1; i >= 0; i--) {
            stack.push(current.children[i]);
        }
    }
    return null;
}

/**
 * Find the properties of an item.
 *
 * @param root - The element that defines the item.
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html#the-properties-of-an-item}
 */
function thePropertiesOfAnItem(root: Element): Element[] {
    const results: Element[] = [];
    const memory: Element[] = [];
    const pending: Element[] = [];
    memory.push(root);
    pushMany(pending, Array.from(root.children));
    if (root.hasAttribute("itemref")) {
        for (const refid of splitTokens(root.getAttribute("itemref"))) {
            const refElmt = findElementById(root, refid);
            if (refElmt) {
                pending.push(refElmt);
            }
        }
    }
    while (pending.length > 0) {
        const current = pending.pop() as Element;
        if (memory.indexOf(current) === -1) {
            memory.push(current);
            if (!current.hasAttribute("itemscope")) {
                pushMany(pending, Array.from(current.children));
            }
            if (current.hasAttribute("itemprop")) {
                if (splitTokens(current.getAttribute("itemprop")).length > 0) {
                    results.push(current);
                }
            }
        }
    }
    results.sort(compareOrder);
    return results;
}

function getElementValue(element: Element): string | Element {
    if (element.hasAttribute("itemscope")) {
        return element;
    }
    if (isElement(element, "meta")) {
        return element.content;
    }
    if (isElement(element, "img") ||
               isElement(element, "audio") ||
               isElement(element, "embed") ||
               isElement(element, "iframe") ||
               isElement(element, "source") ||
               isElement(element, "track") ||
               isElement(element, "video")) {
        return element.src;
    }
    if (isElement(element, "a") ||
               isElement(element, "area") ||
               isElement(element, "link")) {
        return element.href;
    }
    if (isElement(element, "object")) {
        return element.data;
    }
    if (isElement(element, "data") || isElement(element, "meter")) {
        return element.getAttribute("value") || "";
    }
    if (isElement(element, "time")) {
        if (element.hasAttribute("datetime")) {
            return element.getAttribute("datetime") || "";
        }
        return element.textContent || "";
    }
    return element.textContent || "";
}