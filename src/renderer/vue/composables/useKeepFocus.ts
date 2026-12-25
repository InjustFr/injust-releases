import { onBeforeUnmount, onMounted } from 'vue';
import { standInFor } from '../ui/standIn';

const OPEN_DIALOG = ':is([role="dialog"], [role="alertdialog"])[data-state="open"]';

const onPage = (): boolean => document.activeElement === null || document.activeElement === document.body;

export function useKeepFocus(): void {
    let current: Element | null = null;
    let place: Element | null = null;

    const mainColumn = (): HTMLElement | null => document.getElementById('main');

    function giveBack(): void {
        if (!onPage() || current === null) {
            return;
        }
        if (current.isConnected) {
            current = null;
            return;
        }
        const target = [...document.querySelectorAll<HTMLElement>(OPEN_DIALOG)].at(-1) ?? place;
        if (target instanceof HTMLElement) {
            target.focus();
        }
        if (onPage()) {
            mainColumn()?.focus({ preventScroll: true });
        }
    }

    function onFocusIn({ target }: FocusEvent): void {
        if (target instanceof Element) {
            current = target;
            if (mainColumn()?.parentElement?.contains(target) === true) {
                place = target;
            }
        }
    }

    function onFocusOut(): void {
        setTimeout(giveBack);
    }

    const observer = new MutationObserver((records) => {
        if (place?.isConnected === false) {
            place = standInFor(place, records, mainColumn());
        }
        if (current?.isConnected === false) {
            setTimeout(giveBack);
        }
    });

    onMounted(() => {
        document.addEventListener('focusin', onFocusIn);
        document.addEventListener('focusout', onFocusOut);
        observer.observe(document.body, { childList: true, subtree: true });
    });
    onBeforeUnmount(() => {
        document.removeEventListener('focusin', onFocusIn);
        document.removeEventListener('focusout', onFocusOut);
        observer.disconnect();
    });
}
