import type { SongDetailView, StageView, WorkStatus } from '../../src/contract/views';
import type { TestKernel } from './TestKernel';

export class Studio {
    constructor(private readonly app: TestKernel) {}

    async createSong(title = 'She Needs Help'): Promise<string> {
        return (await this.app.data('create-song', { title })).id;
    }

    song(id: string): Promise<SongDetailView> {
        return this.app.data('show-song', { id });
    }

    async stage(songId: string, key: string): Promise<StageView> {
        const stage = (await this.song(songId)).stages.find((candidate) => candidate.key === key);
        if (stage === undefined) {
            throw new Error(`No ${key} stage on ${songId}`);
        }
        return stage;
    }

    async setStage(songId: string, key: string, status: WorkStatus): Promise<SongDetailView> {
        return this.app.data('set-stage-status', { stageId: (await this.stage(songId, key)).id, status });
    }
}
