import * as v from 'valibot';
import { CREDITED_NAME_MAX } from '../../../Domain/Credits/CreditedName';
import { LEGAL_NAME_MAX } from '../../../Domain/Credits/LegalName';
import { flag, text, title } from '../Payload';

const CODE_MAX = 32;

export const contributorFields = {
    creditedName: title(CREDITED_NAME_MAX),
    legalName: v.nullable(text(LEGAL_NAME_MAX)),
    isSelf: flag(),
    sacemMember: flag(),
    ipi: v.nullable(text(CODE_MAX)),
    coad: v.nullable(text(CODE_MAX)),
};
