import type { FootageView } from '../../../../contract/views';
import { FileKind } from '../../../Domain/Library/FileKind';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import type { Id } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { LinkReader } from '../../Library/LinkReader';
import type { VideoHeader, VideoHeaders } from '../../Library/VideoHeaders';
import type { Today } from '../../Today';
import { FootageViews } from '../FootageViews';

export class ShowFootageHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly headers: VideoHeaders,
        private readonly today: Today,
    ) {}

    async handle(): Promise<FootageView> {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const clipLinks = index.linksAmong(index.clipFacts().map((clip) => clip.linkId));
        const folders = index
            .releases()
            .flatMap((release) =>
                index
                    .planOf(release)
                    .steps()
                    .flatMap((step) => index.linksOf({ type: LinkTargetType.PlanStep, id: step.id() })),
            )
            .filter((link) => link.kind() === FileKind.Folder);
        const readings = await this.links.read([...clipLinks, ...folders], index.rootMap());
        const missing = new Set<Id<'FileLink'>>(
            [...readings.values()].filter((reading) => !reading.facts.exists).map((reading) => reading.link.id()),
        );
        const probes = new Map<string, VideoHeader | null>(
            await Promise.all(
                clipLinks.map(async (link): Promise<[string, VideoHeader | null]> => {
                    const reading = readings.get(link.id());
                    return [link.id(), reading?.facts.exists !== true ? null : await this.headers.video(reading.path)];
                }),
            ),
        );
        return new FootageViews(index, index.publishing(today), today, missing).page({ readings, probes, home: this.links.home });
    }
}
