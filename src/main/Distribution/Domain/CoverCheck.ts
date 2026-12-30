import { ImageColour, ImageFormat, type ImageHeader } from '../../Library/Domain/MediaHeader';
import { SheetCheckLevel, SheetFields, type SheetCheck } from './SheetField';

export const COVER_IDEAL_PX = 3000;
export const COVER_MIN_PX = 1000;

export const CoverCheck = {
    checks(header: ImageHeader): SheetCheck[] {
        const checks: SheetCheck[] = [];
        const { width, height } = header;
        if (width !== null && height !== null) {
            const size = { w: width, h: height };
            if (width < COVER_MIN_PX || height < COVER_MIN_PX) {
                checks.push(SheetFields.check('cover.tooSmall', size, SheetCheckLevel.File));
            } else if (width < COVER_IDEAL_PX || height < COVER_IDEAL_PX) {
                checks.push(SheetFields.check('cover.small', size));
            }
            if (width !== height) {
                checks.push(SheetFields.check('cover.notSquare', {}, SheetCheckLevel.File));
            }
        }
        if (header.format !== ImageFormat.Jpeg) {
            checks.push(SheetFields.check('cover.notJpeg'));
        }
        if (header.colour === ImageColour.Cmyk || header.colour === ImageColour.Grey) {
            checks.push(SheetFields.check('cover.colour', { colour: header.colour }, SheetCheckLevel.File));
        }
        return checks;
    },

    facts(header: ImageHeader): string | null {
        if (header.format === ImageFormat.Other && header.width === null) {
            return null;
        }
        const size = header.width === null || header.height === null ? null : `${String(header.width)} × ${String(header.height)} px`;
        return [size, header.format.toUpperCase()].filter((part) => part !== null).join(', ');
    },
};
