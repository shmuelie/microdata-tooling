import { Thing } from './schema-simple.js'
import {jsonify, MicroJsonThing} from './jsonify.js'
import { MultiTypeError, NoTypeError } from './errors.js'

/**
 * Options for parsing micro data.
 */
export interface ParseOptions {
    /**
     * If true, items with more than one type are just skipped; otherwise a {@link MultiTypeError} is thrown.
     */
    skipOnMultiType?: boolean;
    /**
     * If true, items with no type are just skipped; otherwise a {@link NoTypeError} is thrown.
     */
    skipOnNoType?: boolean;
}

/**
 * Read micro data from an HTML element tree.
 *
 * @param element - The root of the HTML element tree.
 * @param options - The options for parsing the tree.
 * @returns The parsed micro data.
 *
 * @throws {@link NoTypeError}
 *
 * An item has no type.
 *
 * @throws {@link MultiTypeError}
 *
 * An item has more than one type.
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html}
 */
export function parse(element: HTMLElement, options: ParseOptions = {}): Thing[] {
    const topLevel = findTopLevel(element);
    const jsoned = jsonify(topLevel);
    const things: Thing[] = [];
    for (const item of jsoned.items) {
        const thing = parseMicroJsonThing(item, options);
        if (thing !== null) {
            things.push(thing);
        }
    }
    return things;
}

function parseMicroJsonThing(item: MicroJsonThing, options: ParseOptions): Thing | null {
    if (typeof item.type === "undefined" || item.type.length == 0) {
        if (options.skipOnNoType) {
            return null;
        }
        throw new NoTypeError("No Type");
    }
    if (item.type.length > 1) {
        if (options.skipOnMultiType) {
            return null;
        }
        throw new MultiTypeError("More than one Type");
    }
    const thing: Thing = {
        "@type": item.type[0]
    };
    if (item.id) {
        thing["identifier"] = item.id;
    }
    for (const propertyName in item.properties) {
        if (!Object.prototype.hasOwnProperty.call(item.properties, propertyName)) {
            continue;
        }
        const propertyValues = item.properties[propertyName];
        switch (propertyValues.length) {
            case 0:
                break;
            case 1: {
                const subThing = getThing(propertyValues[0], options);
                if (subThing !== null) {
                    thing[propertyName] = subThing;
                }
                break;
            }
            default: {
                const arr: Thing[] = [];
                for (const propertyValue of propertyValues) {
                    const subThing = getThing(propertyValue, options);
                    if (subThing !== null) {
                        arr.push(subThing);
                    }
                }
                thing[propertyName] = arr;
                break;
            }
        }
    }
    return thing;
}

function getThing(propertyValue: string | MicroJsonThing, options: ParseOptions): Thing | null {
    return typeof propertyValue === "string" ? propertyValue :  parseMicroJsonThing(propertyValue, options);
}

/**
 *
 * @param element
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html#top-level-microdata-items}
 */
function findTopLevel(element: Element): Element[] {
    const result: Element[] = [];
    const pending: Element[] = [element];
    while (pending.length > 0) {
        const current = pending.pop() as Element;
        if (isTopLevel(current)) {
            result.push(current);
        }
        for (let i = current.children.length - 1; i >= 0; i--) {
            pending.push(current.children[i]);
        }
    }
    return result;
}

function isTopLevel(element: Element): boolean {
    return element.hasAttribute("itemscope") && !element.hasAttribute("itemprop");
}