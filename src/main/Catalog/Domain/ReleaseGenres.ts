import { Title } from '../../Shared/Domain/Title';
import { SameGenres } from './Exception/SameGenres';
import { SubgenreWithoutGenre } from './Exception/SubgenreWithoutGenre';

export const GENRE_MAX = 40;

const genre = (raw: string | null): string | null => {
    if (raw === null) {
        return null;
    }
    const normalized = Title.normalize(raw, GENRE_MAX);
    return normalized === '' ? null : normalized;
};

export class ReleaseGenres {
    private constructor(
        readonly primary: string | null,
        readonly secondary: string | null,
    ) {}

    static of(primary: string | null, secondary: string | null): ReleaseGenres {
        const first = genre(primary);
        const second = genre(secondary);
        if (first === null && second !== null) {
            throw new SubgenreWithoutGenre();
        }
        if (first !== null && second !== null && first.toLocaleLowerCase('en') === second.toLocaleLowerCase('en')) {
            throw new SameGenres(second);
        }
        return new ReleaseGenres(first, second);
    }

    static restore(primary: string | null, secondary: string | null): ReleaseGenres {
        return new ReleaseGenres(primary, secondary);
    }

    static none(): ReleaseGenres {
        return new ReleaseGenres(null, null);
    }
}
