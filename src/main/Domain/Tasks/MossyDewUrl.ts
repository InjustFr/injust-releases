import { InvalidMossyDewUrl } from './Exception/InvalidMossyDewUrl';

export const MOSSYDEW_URL_MAX = 500;

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export class MossyDewUrl {
    private constructor(private readonly value: string) {}

    static of(raw: string): MossyDewUrl {
        const text = raw.trim();
        let url: URL;
        try {
            url = new URL(text);
        } catch {
            throw new InvalidMossyDewUrl();
        }
        const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname));
        if (
            !secure ||
            text.length > MOSSYDEW_URL_MAX ||
            url.username !== '' ||
            url.password !== '' ||
            url.search !== '' ||
            url.hash !== ''
        ) {
            throw new InvalidMossyDewUrl();
        }
        return new MossyDewUrl(`${url.origin}${url.pathname.replace(/\/+$/u, '')}`);
    }

    toString(): string {
        return this.value;
    }
}
