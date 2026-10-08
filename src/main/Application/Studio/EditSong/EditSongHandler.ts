import type { SongDetailView } from '../../../../contract/views';
import { DuplicateIsrc } from '../../../Domain/Studio/Exception/DuplicateIsrc';
import { Isrc } from '../../../Domain/Studio/Isrc';
import { MusicalKey } from '../../../Domain/Studio/MusicalKey';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import { SongTraits } from '../../../Domain/Studio/SongTraits';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { EditSong } from './EditSong';

const blankToNull = (raw: string | null): string | null => (raw === null || raw.trim() === '' ? null : raw);

export class EditSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: EditSong): Promise<SongDetailView> {
        const key = blankToNull(command.key);
        const rawIsrc = blankToNull(command.isrc);
        const traits = SongTraits.of({
            bpm: command.bpm,
            key: key === null ? null : MusicalKey.of(key),
            tuning: command.tuning,
            durationSeconds: command.durationSeconds,
        });
        const isrc = rawIsrc === null ? null : Isrc.of(rawIsrc);
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.id);
            const holder = isrc === null ? null : this.songs.byIsrc(isrc);
            if (isrc !== null && holder !== null && holder.id() !== song.id()) {
                throw new DuplicateIsrc(isrc.toString(), holder.title());
            }
            song.rename(command.title, now);
            song.describe(command.notes, now);
            song.characterize(traits, now);
            song.assignIsrc(isrc, now);
            this.songs.save(song);
        });
        return this.show.handle(command.id);
    }
}
