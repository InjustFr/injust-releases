export class CommandQueue {
    private tail: Promise<unknown> = Promise.resolve();

    enqueue<T>(work: () => T | Promise<T>): Promise<T> {
        const result = this.tail.then(work);
        this.tail = result.catch(() => undefined);
        return result;
    }
}
