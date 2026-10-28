import type { PlanStepView, ReleaseDetailView, ReleaseType, SongDetailView, StageView, WorkStatus } from '../../src/contract/views';
import { insertLegacyVideoSteps } from './LegacyVideoSteps';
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

    async createRelease(title: string, type: ReleaseType, releaseOn: string | null = null): Promise<string> {
        return (await this.app.data('create-release', { title, type, releaseOn, tone: null })).id;
    }

    release(id: string): Promise<ReleaseDetailView> {
        return this.app.data('show-release', { id });
    }

    async addTrack(releaseId: string, songId: string): Promise<ReleaseDetailView> {
        return this.app.data('add-track', { releaseId, songId });
    }

    async addSongs(releaseId: string, titles: readonly string[]): Promise<string[]> {
        const ids: string[] = [];
        for (const title of titles) {
            const id = await this.createSong(title);
            await this.addTrack(releaseId, id);
            ids.push(id);
        }
        return ids;
    }

    async promote(releaseId: string, songId: string, releaseOn: string | null = null): Promise<string> {
        return (await this.app.data('promote-track-to-single', { releaseId, songId, releaseOn })).id;
    }

    async attach(id: string, parentId: string): Promise<ReleaseDetailView> {
        return this.app.data('attach-single', { id, parentId });
    }

    async planStep(releaseId: string, key: string): Promise<PlanStepView> {
        const step = (await this.release(releaseId)).plan.steps.find((candidate) => candidate.templateKey === key);
        if (step === undefined) {
            throw new Error(`No ${key} step on ${releaseId}`);
        }
        return step;
    }

    async setStep(releaseId: string, key: string, status: WorkStatus): Promise<ReleaseDetailView> {
        return this.app.data('set-step-status', { stepId: (await this.planStep(releaseId, key)).id, status });
    }

    async legacyVideoSteps(releaseId: string): Promise<ReleaseDetailView> {
        const { type } = await this.release(releaseId);
        insertLegacyVideoSteps(this.app.kernel.database.path, [[releaseId, type]], this.app.clock.now().toString());
        return this.release(releaseId);
    }
}
