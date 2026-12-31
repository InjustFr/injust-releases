import type { CreatedView } from '../../../../contract/views';
import { newId } from '../../../Shared/Domain/Id';
import { DefaultStageTemplate } from '../../Domain/DefaultStageTemplate';
import { Song } from '../../Domain/Song';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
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
