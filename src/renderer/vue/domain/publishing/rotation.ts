import type { DayString, PostKind, PromotedSongView, PromotionPhase, ReleaseRefView } from '../../../../contract/views';

export type RotationLine =
    | { key: 'publishing.rotation.active'; phase: PromotionPhase; day: DayString }
    | { key: 'publishing.rotation.until'; day: DayString }
    | { key: 'publishing.rotation.next'; day: DayString; kind: PostKind | null }
    | { key: 'publishing.rotation.waitingOwn'; day: DayString }
    | { key: 'publishing.rotation.waitingCampaign'; day: DayString; release: string }
    | { key: 'publishing.rotation.waitingManual'; day: DayString }
    | { key: 'publishing.rotation.stopped'; day: DayString }
    | { key: 'publishing.rotation.backOn'; day: DayString; release: string }
    | { key: 'publishing.rotation.recentOut'; day: DayString };

export type RotationAction = 'stop' | 'promote-now' | 'promote-again' | null;

export type RotationRow =
    | { type: 'song'; song: PromotedSongView; lines: RotationLine[]; action: RotationAction }
    | { type: 'group'; release: ReleaseRefView; day: DayString; songs: PromotedSongView[] };

const sameName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;

function waitingLine(song: PromotedSongView, day: DayString): RotationLine {
    const release = song.joinsWith;
    if (release === null) {
        return { key: 'publishing.rotation.waitingManual', day };
    }
    return release.type === 'single' && sameName(release.title, song.song.title)
        ? { key: 'publishing.rotation.waitingOwn', day }
        : { key: 'publishing.rotation.waitingCampaign', day, release: release.title };
}

export function rotationLines(song: PromotedSongView): RotationLine[] {
    switch (song.state) {
        case 'active': {
            const lines: RotationLine[] = [];
            if (song.since !== null) {
                lines.push({ key: 'publishing.rotation.active', phase: song.phase ?? 'catalogue', day: song.since });
            }
            if (song.stopsOn !== null) {
                lines.push({ key: 'publishing.rotation.until', day: song.stopsOn });
            }
            if (song.nextPost !== null) {
                lines.push({ key: 'publishing.rotation.next', day: song.nextPost.day, kind: song.nextPost.kind });
            }
            return lines;
        }
        case 'waiting':
            return song.joinsOn === null ? [] : [waitingLine(song, song.joinsOn)];
        case 'stopped': {
            const lines: RotationLine[] = [];
            if (song.stoppedOn !== null) {
                lines.push({ key: 'publishing.rotation.stopped', day: song.stoppedOn });
            }
            if (song.backOn !== null && song.backWith !== null) {
                lines.push({ key: 'publishing.rotation.backOn', day: song.backOn, release: song.backWith.title });
            }
            return lines;
        }
        case 'none':
            return song.outSince === null ? [] : [{ key: 'publishing.rotation.recentOut', day: song.outSince }];
    }
}

export function rotationAction(song: PromotedSongView): RotationAction {
    if (song.state === 'active') {
        return 'stop';
    }
    if (song.state === 'stopped' && song.backOn === null) {
        return 'promote-again';
    }
    return 'promote-now';
}

const groupKey = (song: PromotedSongView): string | null =>
    song.state === 'waiting' && song.joinsWith !== null && song.joinsOn !== null ? `${song.joinsWith.id}:${song.joinsOn}` : null;

export function rotationRows(songs: readonly PromotedSongView[], open: ReadonlySet<string>): RotationRow[] {
    const counts = new Map<string, number>();
    for (const song of songs) {
        const key = groupKey(song);
        if (key !== null) {
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    const rows: RotationRow[] = [];
    const placed = new Set<string>();
    for (const song of songs) {
        const key = groupKey(song);
        if (key !== null && (counts.get(key) ?? 0) > 1 && !open.has(key)) {
            if (!placed.has(key) && song.joinsWith !== null && song.joinsOn !== null) {
                placed.add(key);
                rows.push({
                    type: 'group',
                    release: song.joinsWith,
                    day: song.joinsOn,
                    songs: songs.filter((candidate) => groupKey(candidate) === key),
                });
            }
            continue;
        }
        rows.push({ type: 'song', song, lines: rotationLines(song), action: rotationAction(song) });
    }
    return rows;
}

export function rotationGroupKey(row: Extract<RotationRow, { type: 'group' }>): string {
    return `${row.release.id}:${row.day}`;
}
