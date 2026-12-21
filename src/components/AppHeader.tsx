import React, { type FC, useEffect, useRef } from 'react';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

interface AppHeaderParams {
    isHidden?: boolean
}

function focusWithoutScroll(element: HTMLElement) {
    try {
        element.focus({ preventScroll: true });
    } catch {
        element.focus();
    }
}

function openTvDrawer() {
    const drawer = document.querySelector<HTMLElement>('.mainDrawer');
    const firstOption = drawer?.querySelector<HTMLElement>('.navMenuOption');
    if (!drawer || !firstOption) return false;
    drawer.classList.add('tv-nav-open');
    focusWithoutScroll(firstOption);
    return true;
}

function closeTvDrawer(restoreFocus?: HTMLElement | null) {
    document.querySelector<HTMLElement>('.mainDrawer')?.classList.remove('tv-nav-open');
    if (restoreFocus && document.contains(restoreFocus)) {
        focusWithoutScroll(restoreFocus);
    }
}

function hasFocusableToLeft(active: HTMLElement) {
    const activeRect = active.getBoundingClientRect();
    const candidates = document.querySelectorAll<HTMLElement>('button, select, input, a[href], [tabindex]:not([tabindex="-1"])');

    return Array.from(candidates).some(candidate => {
        if (candidate === active
            || candidate.matches(':disabled')
            || candidate.classList.contains('tv-nav-indicator')
            || candidate.closest('.mainDrawer')
            || candidate.closest('.tv-row-items')) return false;

        const style = getComputedStyle(candidate);
        if (style.display === 'none' || style.visibility === 'hidden') return false;

        const rect = candidate.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;

        return rect.right <= activeRect.left + 2
            && rect.bottom > activeRect.top + 2
            && rect.top < activeRect.bottom - 2;
    });
}

function handleDrawerKeyDown(
    event: KeyboardEvent,
    active: HTMLElement,
    returnFocus: React.MutableRefObject<HTMLElement | null>
) {
    if (!active.closest('.mainDrawer')) return false;
    if (event.key === 'ArrowRight' || event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const target = returnFocus.current;
        returnFocus.current = null;
        closeTvDrawer(target);
    }
    return true;
}

function handleIndicatorKeyDown(
    event: KeyboardEvent,
    active: HTMLElement,
    lastContentFocus: React.MutableRefObject<HTMLElement | null>,
    returnFocus: React.MutableRefObject<HTMLElement | null>
) {
    if (!active.classList.contains('tv-nav-indicator')) return false;

    if (event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        returnFocus.current = lastContentFocus.current;
        openTvDrawer();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        const target = returnFocus.current ?? lastContentFocus.current;
        if (!target) return true;
        event.preventDefault();
        event.stopPropagation();
        focusWithoutScroll(target);
        returnFocus.current = null;
    } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        active.click();
    }
    return true;
}

function handleContentKeyDown(
    event: KeyboardEvent,
    active: HTMLElement,
    returnFocus: React.MutableRefObject<HTMLElement | null>
) {
    if (event.key !== 'ArrowLeft') return;
    if (active.closest('.tv-row-items') || active.tagName === 'SELECT') return;
    if (hasFocusableToLeft(active)) return;

    event.preventDefault();
    event.stopPropagation();
    returnFocus.current = active;
    openTvDrawer();
}

const AppHeader: FC<AppHeaderParams> = ({
    isHidden = false
}) => {
    const lastContentFocus = useRef<HTMLElement | null>(null);
    const returnFocus = useRef<HTMLElement | null>(null);

    useEffect(() => {
        // Initialize the UI components after first render
        void import('../scripts/libraryMenu');
    }, []);

    useEffect(() => {
        if (!layoutManager.tv) return;

        const onFocusIn = (event: FocusEvent) => {
            const target = event.target as HTMLElement | null;
            if (!target
                || target.classList.contains('tv-nav-indicator')
                || target.closest('.mainDrawer')) return;
            lastContentFocus.current = target;
        };

        document.addEventListener('focusin', onFocusIn);
        return () => document.removeEventListener('focusin', onFocusIn);
    }, []);

    useEffect(() => {
        if (!layoutManager.tv) return;
        const drawer = document.querySelector<HTMLElement>('.mainDrawer');
        if (!drawer) return;

        const onFocusOut = (event: FocusEvent) => {
            if (!drawer.contains(event.relatedTarget as Node | null)) {
                drawer.classList.remove('tv-nav-open');
            }
        };

        drawer.addEventListener('focusout', onFocusOut);
        return () => drawer.removeEventListener('focusout', onFocusOut);
    }, []);

    useEffect(() => {
        if (!layoutManager.tv) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const active = document.activeElement as HTMLElement | null;
            if (!active) return;
            if (handleDrawerKeyDown(event, active, returnFocus)) return;
            if (handleIndicatorKeyDown(event, active, lastContentFocus, returnFocus)) return;
            handleContentKeyDown(event, active, returnFocus);
        };

        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, []);

    return (
        /**
         * NOTE: These components are not used with the new layouts, but legacy views interact with the elements
         * directly so they need to be present in the DOM. We use display: none to hide them and prevent errors.
         */
        <div className='tv-header-shell' style={isHidden ? { display: 'none' } : undefined}>
            <div className='mainDrawer hide'>
                <div className='mainDrawer-scrollContainer scrollContainer focuscontainer-y' />
            </div>
            <div className='skinHeader focuscontainer-x' />
            <div className='mainDrawerHandle' />
            {layoutManager.tv && (
                <button
                    type='button'
                    className='tv-nav-indicator'
                    tabIndex={-1}
                    aria-label={globalize.translate('Menu')}
                    title={globalize.translate('Menu')}
                    onClick={() => {
                        returnFocus.current = lastContentFocus.current;
                        openTvDrawer();
                    }}
                >
                    <span className='material-icons' aria-hidden='true'>menu</span>
                </button>
            )}
        </div>
    );
};

export default AppHeader;
