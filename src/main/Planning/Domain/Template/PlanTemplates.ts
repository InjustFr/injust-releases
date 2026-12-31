import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import { AlbumPlanTemplate } from './AlbumPlanTemplate';
import { EpPlanTemplate } from './EpPlanTemplate';
import type { PlanTemplate } from './PlanTemplate';
import { SinglePlanTemplate } from './SinglePlanTemplate';

const TEMPLATES: Readonly<Record<ReleaseType, PlanTemplate>> = {
    [ReleaseType.Single]: SinglePlanTemplate,
    [ReleaseType.Ep]: EpPlanTemplate,
    [ReleaseType.Album]: AlbumPlanTemplate,
};

export const PlanTemplates = {
    for(type: ReleaseType): PlanTemplate {
        return TEMPLATES[type];
    },
};
