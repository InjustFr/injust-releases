import type { CreatedView } from '../../../../contract/views';
import { newId } from '../../../Domain/Shared/Id';
import { DefaultStageTemplate } from '../../../Domain/Studio/DefaultStageTemplate';
import { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { CreateSong } from './CreateSong';

export class CreateSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: CreateSong): CreatedView {
        const song = Song.create(newId<'Song'>(), command.title, DefaultStageTemplate, this.today.now());
        this.transaction.run(() => {
            this.songs.add(song);
        });
        return { id: song.id() };
    }
}
