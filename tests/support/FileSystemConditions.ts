import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createTempDir } from './TempDir';

function probe(): { ignoresCase: boolean; ignoresUnicodeForm: boolean; appliesPermissions: boolean } {
    const dir = createTempDir();
    try {
        writeFileSync(dir.join('case'), '');
        writeFileSync(dir.join('é'.normalize('NFD')), '');
        mkdirSync(dir.join('read-only'));
        chmodSync(dir.join('read-only'), 0o555);
        let appliesPermissions = false;
        try {
            writeFileSync(dir.join('read-only', 'file'), '');
        } catch {
            appliesPermissions = true;
        }
        chmodSync(dir.join('read-only'), 0o755);
        return {
            ignoresCase: existsSync(dir.join('CASE')),
            ignoresUnicodeForm: existsSync(dir.join('é'.normalize('NFC'))),
            appliesPermissions,
        };
    } finally {
        dir.dispose();
    }
}

const found = probe();

export const missing = {
    ignoredCase: [!found.ignoresCase, 'needs file names that match whatever their case'],
    ignoredUnicodeForm: [!found.ignoresUnicodeForm, 'needs file names that match whatever their Unicode form (NFC or NFD)'],
    permissions: [!found.appliesPermissions, 'needs folder permissions that apply to the user running the tests'],
} as const;
