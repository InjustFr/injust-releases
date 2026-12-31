import type { SignInFailure } from '../Domain/SignInFailure';

export class SignInFailed extends Error {
    constructor(readonly failure: SignInFailure) {
        super(failure);
    }
}

export interface SignInClient {
    readonly id: string;
    readonly secret: string;
}

export interface SignInRequest {
    readonly client: SignInClient;
    readonly redirectUri: string;
    readonly state: string;
    readonly verifier: string;
    readonly today: string;
}

export interface SignInProvider {
    consentUrl(request: SignInRequest): string;
    complete(request: SignInRequest, code: string, signal: AbortSignal): Promise<string>;
    clientOf(secret: string): SignInClient | null;
}

export interface SignInListening {
    readonly redirectUri: string;
    readonly answer: Promise<{ code: string } | null>;
    close(): void;
}

export interface SignInListener {
    listen(state: string): Promise<SignInListening>;
}

export interface Browser {
    open(url: string): Promise<void>;
}
