import { installApi } from '../application/useApi';

export function heldSongs() {
    const held = new Map<string, (response: unknown) => void>();
    installApi(
        {
            invoke: ((channel: string, request: { id: string }) =>
                channel === 'show-song'
                    ? new Promise((resolve) => held.set(request.id, resolve))
                    : Promise.resolve({ ok: true, data: { contributors: [], songs: [], artist: {} } })) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
    const settle = () => new Promise((resolve) => setTimeout(resolve));
    return {
        answer: async (id: string, data: unknown) => {
            held.get(id)?.({ ok: true, data });
            await settle();
        },
        refuse: async (id: string) => {
            held.get(id)?.({ ok: false, error: { type: 'song.gone', params: {}, violations: [] } });
            await settle();
        },
    };
}
