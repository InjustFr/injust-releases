import { createHash } from 'node:crypto';
import type { Digest } from '../../Application/Tasks/Digest';

export const DIGEST_LENGTH = 8;

export class Sha256Digest implements Digest {
    short(text: string): string {
        return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, DIGEST_LENGTH);
    }
}
