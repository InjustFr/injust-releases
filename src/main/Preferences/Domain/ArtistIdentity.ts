import { Title } from '../../Shared/Domain/Title';

export const ARTIST_NAME_MAX = 120;
export const LABEL_NAME_MAX = 120;

const name = (raw: string | null, max: number): string | null => {
    if (raw === null) {
        return null;
    }
    const normalized = Title.normalize(raw, max);
    return normalized === '' ? null : normalized;
};

export class ArtistIdentity {
    private constructor(
        readonly name: string | null,
        readonly label: string | null,
    ) {}

    static of(artistName: string | null, labelName: string | null): ArtistIdentity {
        return new ArtistIdentity(name(artistName, ARTIST_NAME_MAX), name(labelName, LABEL_NAME_MAX));
    }

    static none(): ArtistIdentity {
        return new ArtistIdentity(null, null);
    }
}
