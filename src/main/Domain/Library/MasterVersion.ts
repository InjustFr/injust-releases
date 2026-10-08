import { InvalidVersion } from './Exception/InvalidVersion';
import { LibraryPath } from './LibraryPath';

const VERSION = /(?:master(?:ing)?|mix|demo|mock-?up)\s*[-_ ]?\s*v?0*(\d{1,3})(?!\d)/iu;

export const MASTER_VERSION_MIN = 1;
export const MASTER_VERSION_MAX = 999;

export const MasterVersion = {
    parse(name: string): number | null {
        const match = VERSION.exec(LibraryPath.stem(name).normalize('NFC'));
        if (match?.[1] === undefined) {
            return null;
        }
        const version = Number(match[1]);
        return version >= MASTER_VERSION_MIN && version <= MASTER_VERSION_MAX ? version : null;
    },

    of(version: number | null): number | null {
        if (version === null) {
            return null;
        }
        if (!Number.isInteger(version) || version < MASTER_VERSION_MIN || version > MASTER_VERSION_MAX) {
            throw new InvalidVersion();
        }
        return version;
    },
};
