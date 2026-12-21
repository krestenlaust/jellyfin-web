let drawerReturnFocus: HTMLElement | null = null;

export function focusWithoutScroll(element: HTMLElement) {
    try {
        element.focus({ preventScroll: true });
    } catch {
        element.focus();
    }
}

export function getTvDrawerReturnFocus() {
    return drawerReturnFocus;
}

export function forgetTvDrawerFocus() {
    drawerReturnFocus = null;
}

export function isTvDrawerOpen() {
    return Boolean(document.querySelector('.mainDrawer.tv-nav-open'));
}

export function openTvDrawer(returnFocusElement?: HTMLElement | null) {
    const drawer = document.querySelector<HTMLElement>('.mainDrawer');
    const firstOption = drawer?.querySelector<HTMLElement>('.navMenuOption');
    if (!drawer || !firstOption) return false;

    if (returnFocusElement !== undefined) {
        drawerReturnFocus = returnFocusElement;
    } else {
        const active = document.activeElement as HTMLElement | null;
        if (active && active !== document.body && !active.closest('.mainDrawer')) {
            drawerReturnFocus = active;
        }
    }

    drawer.classList.add('tv-nav-open');
    focusWithoutScroll(firstOption);
    return true;
}

export function closeTvDrawer(restoreFocus?: HTMLElement | null) {
    const target = restoreFocus ?? drawerReturnFocus;
    document.querySelector<HTMLElement>('.mainDrawer')?.classList.remove('tv-nav-open');
    drawerReturnFocus = null;
    if (target && document.contains(target)) {
        focusWithoutScroll(target);
    }
}
