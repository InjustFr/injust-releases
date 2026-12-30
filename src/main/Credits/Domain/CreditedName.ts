import { Title } from '../../Shared/Domain/Title';
import { EmptyCreditedName } from './Exception/EmptyCreditedName';

export const CREDITED_NAME_MAX = 120;

export const CreditedName = {
    of(raw: string): string {
        const name = Title.normalize(raw, CREDITED_NAME_MAX);
        if (name === '') {
            throw new EmptyCreditedName();
        }
        return name;
    },

    same(a: string, b: string): boolean {
        return a.normalize('NFC').toLocaleLowerCase('und') === b.normalize('NFC').toLocaleLowerCase('und');
    },
};
