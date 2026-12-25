import { describe, expect, it, vi } from 'vitest';
import { ignoreWhenUnavailable } from './unavailableClick';

const click = (ariaDisabled: string | null) => {
    const event = {
        currentTarget: { getAttribute: (name: string) => (name === 'aria-disabled' ? ariaDisabled : null) },
        preventDefault: vi.fn(),
        stopImmediatePropagation: vi.fn(),
    };
    ignoreWhenUnavailable(event as unknown as Event);
    return event;
};

describe('a click on an unavailable button', () => {
    it('neither runs its action nor submits its form', () => {
        const event = click('true');
        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
    });

    it('goes through on an available one', () => {
        for (const event of [click(null), click('false')]) {
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
        }
    });
});
