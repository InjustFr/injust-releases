export const DISTRIBUTOR_MIN_SIDE = 3000;

export type ArtworkVerdict = 'ready' | 'small' | 'notSquare';

export interface ArtworkCheck {
    verdict: ArtworkVerdict;
    key: `release.artwork.${ArtworkVerdict}`;
    width: number;
    height: number;
    ok: boolean;
}

export function artworkCheck(width: number, height: number): ArtworkCheck | null {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return null;
    }
    const verdict: ArtworkVerdict = width !== height ? 'notSquare' : width < DISTRIBUTOR_MIN_SIDE ? 'small' : 'ready';
    return { verdict, key: `release.artwork.${verdict}`, width, height, ok: verdict === 'ready' };
}
