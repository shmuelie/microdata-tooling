import {isArray, isElement, splitTokens} from './utils.js'
import {Thing} from './schema-simple.js'

/**
 * Options for applying micro data.
 */
export interface ApplyOptions {
    /**
     * Format the text for a HyperLink.
     *
     * @remarks
     *
     * If not given or returns null, the content of the link is left alone.
     */
    linkFormatter?: (data: string, elementData: DOMStringMap) => string | null;
    /**
     * Format the text for a time element.
     *
     * @remarks
     *
     * If not given, the content of the time element is left alone.
     */
    timeFormatter?: (data: string, elementData: DOMStringMap) => string;
    /**
     * Format the text for a data element.
     *
     * @remarks
     *
     * If not given, the content of the data element is left alone.
     */
    dataFormatter?: (data: string, elementData: DOMStringMap) => string;
    /**
     * Methods that allow for special handling for types.
     *
     * @remarks
     *
     * If a method returns false, then the properties of the item still go through the usual logic.
     */
    typeHelpers?: {
        /**
         * Map from type to special handler.
         *
         * @remarks
         *
         * If the method returns false, then the properties of the item still go through the usual logic.
         */
        [t: string]: (data: Thing, element: HTMLElement) => boolean;
    };
}

/**
 * Get a property from an object.
 *
 * @remarks
 *
 * Helps keep type safety when trying to access property using indexing.
 *
 * @param obj - Object to get property of.
 * @param propertyName - Name of property to get.
 * @returns The value of the named property if it exists; otherwise, null.
 */
function getProperty<T>(obj: any, propertyName: string): T | null {
    if (Object.prototype.hasOwnProperty.call(obj, propertyName) && obj[propertyName] !== undefined) {
        return obj[propertyName] as T;
    }
    return null;
}

function findScopeRoot(root: HTMLElement): HTMLElement {
    if (root.hasAttribute("itemscope")) {
        return root;
    }
    const pending: Element[] = [];
    for (let i = root.children.length - 1; i >= 0; i--) {
        pending.push(root.children[i]);
    }
    let firstScope: HTMLElement | null = null;
    while (pending.length > 0) {
        const current = pending.pop() as Element;
        if (current.hasAttribute("itemprop")) {
            return root;
        }
        if (current.hasAttribute("itemscope")) {
            if (firstScope === null) {
                firstScope = current as HTMLElement;
            }
        } else {
            for (let i = current.children.length - 1; i >= 0; i--) {
                pending.push(current.children[i]);
            }
        }
    }
    return firstScope || root;
}

function findPropertyElements(scopeRoot: HTMLElement, propertyName: string): HTMLElement[] {
    const results: HTMLElement[] = [];
    const pending: Element[] = [];
    for (let i = scopeRoot.children.length - 1; i >= 0; i--) {
        pending.push(scopeRoot.children[i]);
    }
    while (pending.length > 0) {
        const current = pending.pop() as Element;
        if (current.hasAttribute("itemprop") && splitTokens(current.getAttribute("itemprop")).indexOf(propertyName) !== -1) {
            results.push(current as HTMLElement);
        }
        if (!current.hasAttribute("itemscope")) {
            for (let i = current.children.length - 1; i >= 0; i--) {
                pending.push(current.children[i]);
            }
        }
    }
    return results;
}

function findTemplate(element: HTMLElement, dataType: string): HTMLTemplateElement | null {
    for (const tmpl of Array.from(element.getElementsByTagName("template"))) {
        if (tmpl.dataset.type === dataType) {
            return tmpl;
        }
    }
    return null;
}

/**
 * Apply micro data to an HTML element tree.
 *
 * @remarks
 *
 * Generally, if a value is a string it will be set as the text for an element
 * and if an object it will recurse on the properties. To support values that
 * are an array,
 * {@linkcode https://developer.mozilla.org/en-US/docs/Web/API/HTMLTemplateElement | HTMLTemplateElement}s
 * are used. Each item in the array looks for a template with an attribute
 * `data-type` that matches the type. Strings look for a type of `Text`.
 *
 * @param data - The micro data to apply.
 * @param element - The root of the HTML element tree.
 * @param options - Optional options for applying data.
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html}
 */
export function apply(data: Thing, element: HTMLElement, options: ApplyOptions = {}): void {
    if (typeof data === "string") {
        applyAsString(data, element, options);
    } else if (isArray<Thing>(data)) {
        applyAsArray(data, element, options);
    } else if (options.typeHelpers && Object.prototype.hasOwnProperty.call(options.typeHelpers, data["@type"]) && options.typeHelpers[data["@type"]](data, element)) {
        return;
    } else {
        const scopeRoot = findScopeRoot(element);
        for (const propertyName of Object.keys(data).filter(pn => !pn.startsWith("@"))) {
            const propertyValue = getProperty<Thing>(data, propertyName);
            if (propertyValue !== null) {
                for (const elementProperty of findPropertyElements(scopeRoot, propertyName)) {
                    apply(propertyValue, elementProperty, options);
                }
            }
        }
    }
}

/**
 * Set string data to a {@linkcode https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement | HTMLElement}.
 *
 * @param data - The text data to set.
 * @param element - The {@linkcode https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement | HTMLElement} to set the data on.
 * @param options - Optional options for apply data.
 *
 * @see {@link https://html.spec.whatwg.org/multipage/microdata.html#values}
 */
function applyAsString(data: string, element: HTMLElement, options: ApplyOptions): void {
    if (isElement(element, "meta")) {
        element.content = data;
    } else if (isElement(element, "img") ||
               isElement(element, "audio") ||
               isElement(element, "embed") ||
               isElement(element, "iframe") ||
               isElement(element, "source") ||
               isElement(element, "track") ||
               isElement(element, "video")) {
        element.src = data;
    } else if (isElement(element, "a") ||
               isElement(element, "area") ||
               isElement(element, "link")) {
        element.href = data;
        if (options.linkFormatter && isElement(element, "a")) {
            const text = options.linkFormatter(data, element.dataset);
            if (text) {
                element.textContent = text;
            }
        }
    } else if (isElement(element, "object")) {
        element.data = data;
    } else if (isElement(element, "data")) {
        element.value = data;
        if (options.dataFormatter) {
            element.textContent = options.dataFormatter(data, element.dataset);
        }
    } else if (isElement(element, "meter")) {
        element.value = parseFloat(data);
    } else if (isElement(element, "time")) {
        element.dateTime = data;
        if (options.timeFormatter) {
            element.textContent = options.timeFormatter(data, element.dataset);
        }
    } else {
        element.textContent = data;
    }
}

function applyAsArray(data: Thing[], element: HTMLElement, options: ApplyOptions): void {
    for (const item of data) {
        const dataType = (typeof item === "string") ? "Text" : item["@type"];
        const tmpl = findTemplate(element, dataType);
        if (tmpl && tmpl.content.firstElementChild) {
            const clone = tmpl.content.firstElementChild.cloneNode(true) as HTMLElement;
            apply(item, clone, options);
            element.appendChild(clone);
        }
    }
}