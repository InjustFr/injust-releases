import { constants } from 'node:fs';

const asStreamFlags = (flags: number): string => flags as unknown as string;

export const ReadFlags = {
    follow: asStreamFlags(constants.O_RDONLY | constants.O_NONBLOCK),
    noFollow: asStreamFlags(constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK),
};
