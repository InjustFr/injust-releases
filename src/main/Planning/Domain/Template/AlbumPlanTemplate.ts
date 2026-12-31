import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { PlanTemplate } from './PlanTemplate';
import { templateFor } from './TemplateOffsets';

export const AlbumPlanTemplate: PlanTemplate = templateFor(ReleaseType.Album);
