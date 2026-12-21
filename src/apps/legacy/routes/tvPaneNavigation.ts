const focusableSelector = [
    'button:not([disabled]):not([tabindex="-1"])',
    'a[href]:not([tabindex="-1"])',
    'select:not([disabled]):not([tabindex="-1"])',
    '.focusable:not([disabled]):not([tabindex="-1"])'
].join(',');

export function focusElement(element: HTMLElement | null | undefined): boolean {
    if (!element) return false;
    try {
        element.focus({ preventScroll: true });
    } catch {
        element.focus();
    }
    return true;
}

export function focusFirstFocusable(container: HTMLElement | null | undefined): boolean {
    const target = container?.querySelector<HTMLElement>(focusableSelector);
    return focusElement(target);
}

export function hasFocusableToLeftInPane(active: HTMLElement, pane: HTMLElement): boolean {
    const activeRect = active.getBoundingClientRect();

    return Array.from(pane.querySelectorAll<HTMLElement>(focusableSelector)).some(candidate => {
        if (candidate === active || candidate.getAttribute('aria-hidden') === 'true') return false;

        const style = getComputedStyle(candidate);
        if (style.display === 'none' || style.visibility === 'hidden') return false;

        const rect = candidate.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        if (rect.right > activeRect.left + 2) return false;

        return rect.bottom > activeRect.top + 2 && rect.top < activeRect.bottom - 2;
    });
}

const wrappedGroupSelector = '.tv-episodes-seasons, .tv-details-info-links, .tv-credits-cast';

export function isInWrappedGroup(element: HTMLElement): boolean {
    return Boolean(element.closest(wrappedGroupSelector));
}

export function moveInWrappedGroup(active: HTMLElement, direction: 'left' | 'right'): boolean {
    const group = active.closest<HTMLElement>(wrappedGroupSelector);
    if (!group) return false;

    const items = Array.from(group.querySelectorAll<HTMLElement>(focusableSelector));
    const index = items.indexOf(active);
    const nextIndex = index + (direction === 'right' ? 1 : -1);
    if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return false;

    return focusElement(items[nextIndex]);
}
