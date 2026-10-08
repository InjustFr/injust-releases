import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COVER_KINDS as DOMAIN_COVER_KINDS, RELEASE_NOTES_MAX, RELEASE_TITLE_MAX } from '../../../src/main/Domain/Catalog/Release';
import { FILE_KINDS as DOMAIN_FILE_KINDS } from '../../../src/main/Domain/Library/FileKind';
import { FileKindPolicy } from '../../../src/main/Domain/Library/FileKindPolicy';
import { LINK_LABEL_MAX } from '../../../src/main/Domain/Library/FileLink';
import { ROOT_NAME_MAX } from '../../../src/main/Domain/Library/LibraryRoot';
import { LINK_TARGET_TYPES } from '../../../src/main/Domain/Library/LinkTarget';
import { PLAN_PHASES } from '../../../src/main/Domain/Planning/PlanPhase';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../../src/main/Domain/Planning/PlanStep';
import { Isrc } from '../../../src/main/Domain/Studio/Isrc';
import { MODES as DOMAIN_MODES, TONICS as DOMAIN_TONICS } from '../../../src/main/Domain/Studio/MusicalKey';
import { SONG_NOTES_MAX, SONG_TITLE_MAX } from '../../../src/main/Domain/Studio/Song';
import { BPM_MAX, BPM_MIN, DURATION_MAX, TUNING_MAX } from '../../../src/main/Domain/Studio/SongTraits';
import { STAGE_TITLE_MAX } from '../../../src/main/Domain/Studio/Stage';
import { COVER_KINDS, FILE_KINDS, isVersioned, kindAllowed } from '../../../src/renderer/vue/files/kinds';
import * as limits from '../../../src/renderer/vue/forms/limits';
import { PHASE_ORDER } from '../../../src/renderer/vue/plan/weeks';
import { MODES, TONICS, normaliseIsrc } from '../../../src/renderer/vue/songs/traits';

const RENDERER = new URL('../../../src/renderer/', import.meta.url).pathname;

const filesUnder = (folder: string, extension: string): string[] =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith(extension))
        .map((name) => join(folder, name));

describe('renderer mirrors of domain rules', () => {
    it('field limits match the domain constants', () => {
        expect({ ...limits }).toEqual({
            RELEASE_TITLE_MAX,
            RELEASE_NOTES_MAX,
            UPC_INPUT_MAX: limits.UPC_INPUT_MAX,
            SONG_TITLE_MAX,
            SONG_NOTES_MAX,
            STAGE_TITLE_MAX,
            STEP_TITLE_MAX,
            STEP_NOTES_MAX,
            ROOT_NAME_MAX,
            LINK_LABEL_MAX,
            BPM_MIN,
            BPM_MAX,
            TUNING_MAX,
            DURATION_MAX,
            DURATION_INPUT_MAX: limits.DURATION_INPUT_MAX,
            ISRC_LENGTH: Isrc.of('FR-X20-26-12345').toString().length,
        });
    });

    it('components take their field limits from forms/limits, never a literal', () => {
        for (const file of filesUnder(join(RENDERER, 'vue', 'components'), '.vue')) {
            const source = readFileSync(file, 'utf8');
            expect(source, file).not.toMatch(/maxlength="\d/u);
            expect(source, file).not.toMatch(/const (?:[A-Z]+_)?(?:TITLE|NOTES|LABEL|UPC|ROOT_NAME)_MAX = \d/u);
        }
    });

    it('the file kind table matches FileKindPolicy (F3), with the same versioned and cover kinds', () => {
        expect([...FILE_KINDS]).toEqual([...DOMAIN_FILE_KINDS]);
        for (const kind of DOMAIN_FILE_KINDS) {
            expect(isVersioned(kind), kind).toBe(FileKindPolicy.isVersioned(kind));
            for (const target of LINK_TARGET_TYPES) {
                expect(kindAllowed(kind, target), `${kind} on ${target}`).toBe(FileKindPolicy.allows(kind, target));
            }
        }
        expect([...COVER_KINDS]).toEqual([...DOMAIN_COVER_KINDS]);
    });

    it('musical keys, plan phases and ISRC normalisation match the domain', () => {
        expect([...TONICS]).toEqual([...DOMAIN_TONICS]);
        expect([...MODES]).toEqual([...DOMAIN_MODES]);
        expect([...PHASE_ORDER]).toEqual([...PLAN_PHASES]);
        for (const raw of ['FR-X20-26-12345', 'frx 20 2612345', ' gb-abc-26-00001 ']) {
            expect(normaliseIsrc(raw)).toBe(Isrc.of(raw).toString());
        }
    });

    it('the window background before the page paints is the paper and sleeve tokens', () => {
        const appearance = readFileSync(new URL('../../../src/main/Presentation/Native/ElectronAppearance.ts', import.meta.url), 'utf8');
        const tokens = readFileSync(join(RENDERER, 'styles', 'tokens.css'), 'utf8');
        const light = /light: '(#[0-9a-f]{6})'/u.exec(appearance)?.[1];
        const dark = /dark: '(#[0-9a-f]{6})'/u.exec(appearance)?.[1];
        expect(light).toBe(/--proof-white: (#[0-9a-f]{6});/u.exec(tokens)?.[1]);
        expect(dark).toBe(/--sleeve-black: (#[0-9a-f]{6});/u.exec(tokens)?.[1]);
    });
});
