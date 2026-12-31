import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { PlanTemplate } from './PlanTemplate';
import { templateFor } from './TemplateOffsets';

export const EpPlanTemplate: PlanTemplate = templateFor(ReleaseType.Ep);
