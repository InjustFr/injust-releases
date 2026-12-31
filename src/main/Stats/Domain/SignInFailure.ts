export const SignInFailure = {
    Refused: 'refused',
    Timeout: 'timeout',
    Client: 'client',
    Permission: 'permission',
    ApiOff: 'api_off',
    NoChannel: 'no_channel',
    Browser: 'browser',
    Unreachable: 'unreachable',
} as const;
export type SignInFailure = (typeof SignInFailure)[keyof typeof SignInFailure];
