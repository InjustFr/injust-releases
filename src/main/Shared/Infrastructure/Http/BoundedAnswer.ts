export async function boundedAnswer(response: Response, maxBytes: number): Promise<string | null> {
    if (response.body === null) {
        return '';
    }
    if (Number(response.headers.get('content-length') ?? 0) > maxBytes) {
        await response.body.cancel();
        return null;
    }
    const reader: ReadableStreamDefaultReader<Uint8Array> = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) {
            return Buffer.concat(chunks).toString('utf8');
        }
        length += value.byteLength;
        if (length > maxBytes) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
}
