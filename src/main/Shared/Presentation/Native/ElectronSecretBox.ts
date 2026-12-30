import { safeStorage } from 'electron';
import type { SecretBox } from './SecretBox';

export class ElectronSecretBox implements SecretBox {
    seal(secret: string): string {
        if (!safeStorage.isEncryptionAvailable()) {
            throw new Error('The macOS keychain cannot encrypt the token.');
        }
        return safeStorage.encryptString(secret).toString('base64');
    }

    open(sealed: string): string | null {
        try {
            return safeStorage.decryptString(Buffer.from(sealed, 'base64'));
        } catch {
            return null;
        }
    }
}
