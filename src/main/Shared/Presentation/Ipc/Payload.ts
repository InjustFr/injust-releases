import * as v from 'valibot';
import { ULID_PATTERN } from '../../Domain/Id';

export const ValidationKey = {
    Required: 'required',
    TooLong: 'too_long',
    InvalidDate: 'invalid_date',
    InvalidId: 'invalid_id',
    InvalidChoice: 'invalid_choice',
    InvalidNumber: 'invalid_number',
    TooMany: 'too_many',
    InvalidPath: 'invalid_path',
    InvalidUrl: 'invalid_url',
    UnexpectedField: 'unexpected_field',
    InvalidPayload: 'invalid_payload',
} as const;
export type ValidationKey = (typeof ValidationKey)[keyof typeof ValidationKey];

export const PATH_MAX = 4096;

const codePoints = (value: string): number => Array.from(value).length;

function objectMessage(issue: v.StrictObjectIssue): ValidationKey {
    if (issue.expected === 'never') {
        return ValidationKey.UnexpectedField;
    }
    if (issue.path !== undefined && issue.input === undefined) {
        return ValidationKey.Required;
    }
    return ValidationKey.InvalidPayload;
}

export function object<const E extends v.ObjectEntries>(entries: E) {
    return v.strictObject(entries, objectMessage);
}

export function empty() {
    return object({});
}

export function id() {
    return v.pipe(v.string(ValidationKey.InvalidId), v.regex(ULID_PATTERN, ValidationKey.InvalidId));
}

export function day() {
    return v.pipe(v.string(ValidationKey.InvalidDate), v.isoDate(ValidationKey.InvalidDate));
}

export function instant() {
    return v.pipe(v.string(ValidationKey.InvalidDate), v.isoTimestamp(ValidationKey.InvalidDate));
}

export function title(max: number) {
    return v.pipe(
        v.string(ValidationKey.Required),
        v.trim(),
        v.nonEmpty(ValidationKey.Required),
        v.check((value) => codePoints(value) <= max, ValidationKey.TooLong),
    );
}

export function text(max: number) {
    return v.pipe(
        v.string(ValidationKey.TooLong),
        v.trim(),
        v.check((value) => codePoints(value) <= max, ValidationKey.TooLong),
    );
}

export function choice<const T extends readonly string[]>(values: T) {
    return v.picklist(values, ValidationKey.InvalidChoice);
}

export function int(min: number, max: number) {
    return v.pipe(
        v.number(ValidationKey.InvalidNumber),
        v.integer(ValidationKey.InvalidNumber),
        v.minValue(min, ValidationKey.InvalidNumber),
        v.maxValue(max, ValidationKey.InvalidNumber),
    );
}

export function integer() {
    return v.pipe(v.number(ValidationKey.InvalidNumber), v.safeInteger(ValidationKey.InvalidNumber));
}

export function flag() {
    return v.boolean(ValidationKey.InvalidChoice);
}

export function number() {
    return v.pipe(v.number(ValidationKey.InvalidNumber), v.finite(ValidationKey.InvalidNumber));
}

export function path() {
    return v.pipe(
        v.string(ValidationKey.InvalidPath),
        v.startsWith('/', ValidationKey.InvalidPath),
        v.maxLength(PATH_MAX, ValidationKey.InvalidPath),
        v.check((value) => !value.includes('\0'), ValidationKey.InvalidPath),
    );
}

export function list<const S extends v.GenericSchema>(item: S, max: number) {
    return v.pipe(v.array(item, ValidationKey.InvalidChoice), v.maxLength(max, ValidationKey.TooMany));
}

export function httpsUrl() {
    return v.pipe(v.string(ValidationKey.InvalidUrl), v.url(ValidationKey.InvalidUrl), v.startsWith('https://', ValidationKey.InvalidUrl));
}

export const POST_KEY_PATTERN =
    /^(e:[0-9A-HJKMNP-TV-Z]{26}:\d{4}-\d{2}-\d{2}[a-z]?|r:([0-9A-HJKMNP-TV-Z]{26}|\d{4}-\d{2}-\d{2})|w:[0-9A-HJKMNP-TV-Z]{26}:(-1|0|1):[0-2]|[0-9A-HJKMNP-TV-Z]{26})$/;
export const SLOT_KEY_PATTERN =
    /^(e:[0-9A-HJKMNP-TV-Z]{26}:\d{4}-\d{2}-\d{2}[a-z]?|r:([0-9A-HJKMNP-TV-Z]{26}|\d{4}-\d{2}-\d{2})|w:[0-9A-HJKMNP-TV-Z]{26}:(-1|0|1):[0-2])$/;

export function postKey() {
    return v.pipe(v.string(ValidationKey.InvalidId), v.regex(POST_KEY_PATTERN, ValidationKey.InvalidId));
}

export const CLIP_POST_KEY_PATTERN =
    /^(e:[0-9A-HJKMNP-TV-Z]{26}:\d{4}-\d{2}-\d{2}[a-z]?|r:([0-9A-HJKMNP-TV-Z]{26}|\d{4}-\d{2}-\d{2})|w:[0-9A-HJKMNP-TV-Z]{26}:(-1|0|1):[0-2]|s:[0-9A-HJKMNP-TV-Z]{26}|[0-9A-HJKMNP-TV-Z]{26})$/;

export function clipPostKey() {
    return v.pipe(v.string(ValidationKey.InvalidId), v.regex(CLIP_POST_KEY_PATTERN, ValidationKey.InvalidId));
}

export function slotKey() {
    return v.pipe(v.string(ValidationKey.InvalidId), v.regex(SLOT_KEY_PATTERN, ValidationKey.InvalidId));
}

export const ANY_POST_KEY_PATTERN =
    /^(e:[0-9A-HJKMNP-TV-Z]{26}:\d{4}-\d{2}-\d{2}[a-z]?|r:([0-9A-HJKMNP-TV-Z]{26}|\d{4}-\d{2}-\d{2})|w:[0-9A-HJKMNP-TV-Z]{26}:(-1|0|1):[0-2]|s:[0-9A-HJKMNP-TV-Z]{26}|[0-9A-HJKMNP-TV-Z]{26})$/;

export function anyPostKey() {
    return v.pipe(v.string(ValidationKey.InvalidId), v.regex(ANY_POST_KEY_PATTERN, ValidationKey.InvalidId));
}
