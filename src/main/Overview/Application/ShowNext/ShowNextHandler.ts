import type { NextView } from '../../../../contract/views';
import { AgendaWindow } from '../../../Planning/Domain/AgendaWindow';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import { releaseRef } from '../../../Catalog/Application/ReleaseRef';
import { ReleaseViews } from '../ReleaseViews';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { LinkReader } from '../../../Library/Application/LinkReader';
import { SeriesViews } from '../../../Publishing/Application/SeriesViews';
import type { Today } from '../../../Shared/Application/Today';
import { AgendaViews } from '../AgendaViews';

export class ShowNextHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
    ) {}

    async handle(): Promise<NextView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        const releases = index.releases();
        const missing = await this.links.missing(index.linksAmong(index.linksToProbe(releases)), index.rootMap());
        const views = new ReleaseViews(index, today, missing);
        const agenda = new AgendaViews(index, views, today);
        const next = releases.find((release) => release.releaseOn() !== null && !release.isOut(today)) ?? null;
        const celebration = releases.find((release) => release.isOut(today) && release.celebratedAt() === null) ?? null;
        return {
            today: today.toString(),
            weekEnd: AgendaWindow.weekEnd(today).toString(),
            nextWeekEnd: AgendaWindow.nextWeekEnd(today).toString(),
            horizon: AgendaWindow.horizon(today).toString(),
            nextRelease: next === null ? null : views.summary(next),
            celebration: celebration === null ? null : releaseRef(celebration, today),
            ...agenda.agenda(),
            unscheduled: releases.filter((release) => release.releaseOn() === null).map((release) => views.summary(release)),
            focusSongs: agenda.focusSongs(),
            videosToday: agenda.videosToday(),
            pilotsDue: new SeriesViews(index, today).pilotsDue(),
        };
    }
}
