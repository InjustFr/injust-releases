import { Title } from '../../Shared/Domain/Title';
import { ShortLegalName } from './Exception/ShortLegalName';

export const LEGAL_NAME_MIN = 3;
export const LEGAL_NAME_MAX = 120;

export const LegalName = {
    of(raw: string | null): string | null {
        if (raw === null) {
            return null;
        }
        const name = Title.normalize(raw, LEGAL_NAME_MAX);
        if (name === '') {
            return null;
        }
        if (Array.from(name).length < LEGAL_NAME_MIN) {
            throw new ShortLegalName(name);
        }
        return name;
    },
};
