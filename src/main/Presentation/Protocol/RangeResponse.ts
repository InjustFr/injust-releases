export type OpenRange = (start: number, end: number) => ReadableStream<Uint8Array>;

export interface ByteRange {
    readonly start: number;
    readonly end: number;
}

const RANGE = /^bytes=\s*(\d*)\s*-\s*(\d*)\s*$/u;

export const RangeResponse = {
    parse(header: string | null, size: number): ByteRange | 'unsatisfiable' | null {
        if (header === null || header.trim() === '') {
            return null;
        }
        const first = header.split(',')[0] ?? '';
        const match = RANGE.exec(first.trim().replace(/^bytes=\s*/u, 'bytes='));
        if (match === null) {
            return null;
        }
        const [, from = '', to = ''] = match;
        if (from === '' && to === '') {
            return null;
        }
        if (from === '') {
            const suffix = Number(to);
            if (suffix === 0 || size === 0) {
                return 'unsatisfiable';
            }
            return { start: Math.max(0, size - suffix), end: size - 1 };
        }
        const start = Number(from);
        const end = to === '' ? size - 1 : Math.min(Number(to), size - 1);
        if (start >= size || start > end) {
            return 'unsatisfiable';
        }
        return { start, end };
    },

    build(header: string | null, size: number, contentType: string, open: OpenRange): Response {
        const base = {
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
        };
        const range = RangeResponse.parse(header, size);
        if (range === 'unsatisfiable') {
            return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${String(size)}` } });
        }
        if (range === null) {
            const body = size === 0 ? null : open(0, size - 1);
            return new Response(body, { status: 200, headers: { ...base, 'Content-Length': String(size) } });
        }
        return new Response(open(range.start, range.end), {
            status: 206,
            headers: {
                ...base,
                'Content-Length': String(range.end - range.start + 1),
                'Content-Range': `bytes ${String(range.start)}-${String(range.end)}/${String(size)}`,
            },
        });
    },
};
