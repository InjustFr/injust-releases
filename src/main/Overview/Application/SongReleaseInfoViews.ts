import type { SongDetailView, SongMetadataView } from '../../../contract/views';
import type { Song } from '../../Studio/Domain/Song';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import { CreditsViews } from '../../Credits/Application/CreditsViews';

export type SongReleaseInfoView = Pick<SongDetailView, 'metadata' | 'lyrics' | 'credits' | 'sacemDeclaredOn'>;

export const SongReleaseInfoViews = {
    metadata(song: Song): SongMetadataView {
        const metadata = song.metadata();
        return {
            versionLabel: metadata.versionLabel(),
            language: metadata.language()?.toString() ?? null,
            explicit: metadata.explicit(),
            instrumental: metadata.isInstrumental(),
            previewStartSeconds: metadata.previewStart(),
            iswc: metadata.iswc()?.display() ?? null,
            publisher: metadata.publisher(),
            followPhono: metadata.followsPhono(),
        };
    },

    of(song: Song, index: CatalogIndex): SongReleaseInfoView {
        return {
            metadata: SongReleaseInfoViews.metadata(song),
            lyrics: song.lyrics()?.toString() ?? null,
            credits: CreditsViews.song(index.creditsOf(song.id()), index.people(), index.allCredits()),
            sacemDeclaredOn: song.sacemDeclaredOn()?.toString() ?? null,
        };
    },
};
