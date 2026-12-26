/**
 * Check if an object is an array of a type
 *
 * @remarks
 *
 * Pretty much just an Array.isArray call. Doesn't actually check if the array is of the given type.
 *
 * @param obj - The object to check.
 * @returns true if obj is an Array; false otherwise.
 *
 * @internal
 */
export function isArray<T>(obj: any): obj is T[] {
    return typeof obj === "object" && Array.isArray(obj);
}

/**
 * Check if an {@link Element} is the specified {@link HTMLElement}.
 *
 * @param element - The {@link Element} to test.
 * @param tag - The HTML Element tag to test for.
 * @returns true if element is the requested tag; otherwise, false.
 *
 * @internal
 */
export function isElement<T extends keyof HTMLElementTagNameMap>(element: Element, tag: T): element is HTMLElementTagNameMap[T]  {
    return element.tagName === tag.toUpperCase();
}

/**
 * Push all items in an array to an array.
 *
 * @param arr - The array to push to.
 * @param items - The array to push from.
 *
 * @internal
 */
export function pushMany<T>(arr: T[], items: T[]): void {
    arr.push.apply(arr, items);
}

/**
 * Split a space-separated HTML attribute value into unique non-empty tokens
 * using WHATWG ASCII whitespace.
 *
 * @param value - The attribute value to split.
 * @returns Unique non-empty tokens in order of first appearance.
 *
 * @internal
 */
export function splitTokens(value: string | null): string[] {
    if (!value) {
        return [];
    }
    const tokens: string[] = [];
    for (const token of value.split(/[\t\n\f\r ]+/)) {
        if (token.length > 0 && tokens.indexOf(token) === -1) {
            tokens.push(token);
        }
    }
    return tokens;
}