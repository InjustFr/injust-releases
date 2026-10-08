import { InvalidPlan } from './InvalidPlan';

export class OffsetOutOfRange extends InvalidPlan {
    constructor(min: number, max: number) {
        super('step.offset_out_of_range', { min, max });
    }
}
