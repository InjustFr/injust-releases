import { describe, expect, it } from 'vitest';
import { RangeResponse } from '../../../../src/main/Shared/Presentation/Protocol/RangeResponse';

const bytes = Uint8Array.from({ length: 100 }, (_, index) => index);

const opener = (opened: [number, number][]) => (start: number, end: number) => {
    opened.push([start, end]);
    return new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(bytes.slice(start, end + 1));
            controller.close();
        },
    });
};

async function respond(header: string | null, size = 100): Promise<{ response: Response; body: number[]; opened: [number, number][] }> {
    const opened: [number, number][] = [];
    const response = RangeResponse.build(header, size, 'audio/wav', opener(opened));
    const body = response.body === null ? [] : [...new Uint8Array(await response.arrayBuffer())];
    return { response, body, opened };
}

describe('RangeResponse', () => {
    it('answers 200 with the whole file without a Range header', async () => {
        const { response, body } = await respond(null);
        expect(response.status).toBe(200);
        expect(response.headers.get('content-length')).toBe('100');
        expect(response.headers.get('accept-ranges')).toBe('bytes');
        expect(response.headers.get('content-type')).toBe('audio/wav');
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
        expect(body).toHaveLength(100);
    });

    it.each([
        ['bytes=0-', 0, 99],
        ['bytes=10-19', 10, 19],
        ['bytes=90-500', 90, 99],
        ['bytes=-10', 90, 99],
        ['bytes=-500', 0, 99],
        ['bytes=5-9, 20-30', 5, 9],
    ])('answers %s with 206 and bytes %i to %i', async (header, start, end) => {
        const { response, body, opened } = await respond(header);
        expect(response.status).toBe(206);
        expect(response.headers.get('content-range')).toBe(`bytes ${String(start)}-${String(end)}/100`);
        expect(response.headers.get('content-length')).toBe(String(end - start + 1));
        expect(opened).toEqual([[start, end]]);
        expect(body).toEqual([...bytes.slice(start, end + 1)]);
    });

    it.each(['bytes=100-', 'bytes=50-40', 'bytes=-0'])('answers %s with 416', async (header) => {
        const { response, opened } = await respond(header);
        expect(response.status).toBe(416);
        expect(response.headers.get('content-range')).toBe('bytes */100');
        expect(opened).toEqual([]);
    });

    it.each(['items=0-1', 'bytes=a-b', 'bytes=-', ''])('ignores the malformed header %s', async (header) => {
        expect((await respond(header)).response.status).toBe(200);
    });

    it('answers an empty file without opening it', async () => {
        const { response, opened } = await respond(null, 0);
        expect([response.status, response.headers.get('content-length'), opened]).toEqual([200, '0', []]);
        expect((await respond('bytes=0-', 0)).response.status).toBe(416);
    });
});
