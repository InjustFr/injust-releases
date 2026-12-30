import { OptionalText } from '../../Shared/Domain/OptionalText';
import { PreviewOutOfRange } from './Exception/PreviewOutOfRange';
import { Iswc } from './Iswc';
import { SongLanguage } from './SongLanguage';

export const VERSION_LABEL_MAX = 40;
export const PUBLISHER_MAX = 120;
export const PREVIEW_LENGTH_SECONDS = 30;
export const PREVIEW_MIN_DURATION_SECONDS = 77;
export const PREVIEW_START_MAX = 5998;

export interface SongMetadataInput {
    versionLabel: string | null;
    language: string | null;
    explicit: boolean | null;
    instrumental: boolean;
    previewStartSeconds: number | null;
    iswc: string | null;
    publisher: string | null;
    followPhono: boolean;
}

export interface SongMetadataFields {
    versionLabel: string | null;
    language: SongLanguage | null;
    explicit: boolean | null;
    instrumental: boolean;
    previewStart: number | null;
    iswc: Iswc | null;
    publisher: string | null;
    followPhono: boolean;
}

const WRAPPED = /^[([](.*)[)\]]$/su;

const blank = (raw: string | null): string | null => (raw === null || raw.trim() === '' ? null : raw.trim());

const minutes = (seconds: number): string => `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

export class SongMetadata {
    private constructor(private readonly fields: SongMetadataFields) {}

    static of(input: SongMetadataInput, durationSeconds: number | null): SongMetadata {
        const label = blank(input.versionLabel);
        const language = blank(input.language);
        const iswc = blank(input.iswc);
        return new SongMetadata({
            versionLabel: OptionalText.of(label === null ? null : (WRAPPED.exec(label)?.[1] ?? label), VERSION_LABEL_MAX),
            language: language === null ? null : SongLanguage.of(language),
            explicit: input.explicit,
            instrumental: input.instrumental,
            previewStart: SongMetadata.previewStart(input.previewStartSeconds, durationSeconds),
            iswc: iswc === null ? null : Iswc.of(iswc),
            publisher: OptionalText.of(input.publisher, PUBLISHER_MAX),
            followPhono: input.followPhono,
        });
    }

    static restore(fields: SongMetadataFields): SongMetadata {
        return new SongMetadata({ ...fields });
    }

    static empty(): SongMetadata {
        return new SongMetadata({
            versionLabel: null,
            language: null,
            explicit: null,
            instrumental: false,
            previewStart: null,
            iswc: null,
            publisher: null,
            followPhono: false,
        });
    }

    static previewMax(durationSeconds: number | null): number | null {
        if (durationSeconds === null) {
            return PREVIEW_START_MAX;
        }
        return durationSeconds < PREVIEW_MIN_DURATION_SECONDS ? null : durationSeconds - PREVIEW_LENGTH_SECONDS;
    }

    static previewFits(previewStart: number, durationSeconds: number | null): boolean {
        const max = SongMetadata.previewMax(durationSeconds);
        return max !== null && previewStart <= max;
    }

    private static previewStart(seconds: number | null, durationSeconds: number | null): number | null {
        if (seconds === null) {
            return null;
        }
        const max = SongMetadata.previewMax(durationSeconds);
        if (!Number.isInteger(seconds) || seconds < 0 || max === null || seconds > max) {
            throw new PreviewOutOfRange(minutes(max ?? 0));
        }
        return seconds;
    }

    toFields(): SongMetadataFields {
        return { ...this.fields };
    }

    versionLabel(): string | null {
        return this.fields.versionLabel;
    }

    language(): SongLanguage | null {
        return this.fields.language;
    }

    explicit(): boolean | null {
        return this.fields.explicit;
    }

    isInstrumental(): boolean {
        return this.fields.instrumental;
    }

    previewStart(): number | null {
        return this.fields.previewStart;
    }

    iswc(): Iswc | null {
        return this.fields.iswc;
    }

    publisher(): string | null {
        return this.fields.publisher;
    }

    followsPhono(): boolean {
        return this.fields.followPhono;
    }
}
