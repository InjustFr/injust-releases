import { ReleaseType } from '../../Catalog/ReleaseType';
import type { PlanTemplate } from './PlanTemplate';
import { templateFor } from './TemplateOffsets';

export const SinglePlanTemplate: PlanTemplate = templateFor(ReleaseType.Single);
