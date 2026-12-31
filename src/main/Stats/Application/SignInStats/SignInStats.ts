import type { SignInClient } from '../SignIn';

export interface SignInStats {
    readonly client: SignInClient | null;
}
