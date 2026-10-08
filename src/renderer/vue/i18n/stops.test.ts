import { describe, expect, it } from 'vitest';
import { tidyStops } from './stops';

describe('tidyStops', () => {
    it('drops the full stop after an abbreviated French date that ends a sentence', () => {
        expect(tidyStops('Single, ven. 30 juil..')).toBe('Single, ven. 30 juil.');
        expect(tidyStops('Ensuite : Séance photo, ven. 9 juil.. Rien d’autre.')).toBe('Ensuite : Séance photo, ven. 9 juil. Rien d’autre.');
    });

    it('leaves single stops, ellipses and three dots alone', () => {
        expect(tidyStops('Single, Fri 30 Jul.')).toBe('Single, Fri 30 Jul.');
        expect(tidyStops('Choose a file…')).toBe('Choose a file…');
        expect(tidyStops('Wait...')).toBe('Wait...');
    });
});
