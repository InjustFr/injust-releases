import { StepKey } from './StepKey';

export const POSTING_STEPS = [StepKey.CoverReveal, StepKey.TracklistReveal, StepKey.SnippetPosted, StepKey.VideoPosted] as const;

export type PostingStep = (typeof POSTING_STEPS)[number];

export const isPostingStep = (key: StepKey | null): key is PostingStep => POSTING_STEPS.some((posting) => posting === key);
