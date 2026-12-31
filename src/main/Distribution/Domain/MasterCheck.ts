import { AudioFormat, type AudioHeader } from '../../Library/Domain/MediaHeader';
import { CopyText } from './CopyText';
import { SheetCheckLevel, SheetFields, type SheetCheck } from './SheetField';

export const MIN_SAMPLE_RATE = 44100;
export const MIN_BIT_DEPTH = 16;
export const DURATION_TOLERANCE_SECONDS = 1;

const kHz = (rate: number): string => String(Math.round(rate / 10) / 100);

export const MasterCheck = {
    checks(header: AudioHeader): SheetCheck[] {
        const checks: SheetCheck[] = [];
        if (header.format === AudioFormat.Mp3 || header.format === AudioFormat.M4a || header.format === AudioFormat.Other) {
            checks.push(SheetFields.check('audio.format', { format: header.format }, SheetCheckLevel.File));
        }
        const lowRate = header.sampleRate !== null && header.sampleRate < MIN_SAMPLE_RATE;
        const lowDepth = header.bitDepth !== null && header.bitDepth < MIN_BIT_DEPTH;
        if (lowRate || lowDepth) {
            checks.push(
                SheetFields.check(
                    'audio.rate',
                    {
                        ...(header.sampleRate === null ? {} : { rate: kHz(header.sampleRate) }),
                        ...(header.bitDepth === null ? {} : { bits: header.bitDepth }),
                    },
                    SheetCheckLevel.File,
                ),
            );
        }
        return checks;
    },

    durationCheck(songSeconds: number | null, header: AudioHeader | null): SheetCheck | null {
        const master = header?.seconds ?? null;
        if (songSeconds === null || master === null || Math.abs(master - songSeconds) <= DURATION_TOLERANCE_SECONDS) {
            return null;
        }
        return SheetFields.check('duration.mismatch', { master: CopyText.duration(master), song: CopyText.duration(songSeconds) });
    },

    facts(header: AudioHeader): string | null {
        if (header.format === AudioFormat.Other && header.sampleRate === null) {
            return null;
        }
        const parts = [
            header.format.toUpperCase(),
            header.sampleRate === null ? null : `${kHz(header.sampleRate)} kHz`,
            header.bitDepth === null ? null : `${String(header.bitDepth)}-bit`,
            header.seconds === null ? null : CopyText.duration(header.seconds),
        ];
        return parts.filter((part) => part !== null).join(', ');
    },
};
