export type ExceptionParams = Readonly<Record<string, string | number>>;

export abstract class DomainException extends Error {
    protected constructor(
        readonly key: string,
        readonly params: ExceptionParams = {},
    ) {
        super(key);
        this.name = new.target.name;
    }
}
