export interface SecretBox {
    seal(secret: string): string;
    open(sealed: string): string | null;
}
