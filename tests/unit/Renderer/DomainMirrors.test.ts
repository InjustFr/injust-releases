import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COVER_KINDS as DOMAIN_COVER_KINDS, RELEASE_NOTES_MAX, RELEASE_TITLE_MAX } from '../../../src/main/Catalog/Domain/Release';
import { FILE_KINDS as DOMAIN_FILE_KINDS } from '../../../src/main/Library/Domain/FileKind';
import { FileKindPolicy } from '../../../src/main/Library/Domain/FileKindPolicy';
import { LINK_LABEL_MAX } from '../../../src/main/Library/Domain/FileLink';
import { ROOT_NAME_MAX } from '../../../src/main/Library/Domain/LibraryRoot';
import { LINK_TARGET_TYPES } from '../../../src/main/Library/Domain/LinkTarget';
import { PLAN_PHASES } from '../../../src/main/Planning/Domain/PlanPhase';
import { SHOOT_KEYS as DOMAIN_SHOOT_KEYS } from '../../../src/main/Planning/Domain/Template/ShootKeys';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../../src/main/Planning/Domain/PlanStep';
import { Isrc } from '../../../src/main/Studio/Domain/Isrc';
import { MODES as DOMAIN_MODES, TONICS as DOMAIN_TONICS } from '../../../src/main/Studio/Domain/MusicalKey';
import { SONG_NOTES_MAX, SONG_TITLE_MAX } from '../../../src/main/Studio/Domain/Song';
import { BPM_MAX, BPM_MIN, DURATION_MAX, TUNING_MAX } from '../../../src/main/Studio/Domain/SongTraits';
import { STAGE_TITLE_MAX } from '../../../src/main/Studio/Domain/Stage';
import { PLATFORMS as DOMAIN_PLATFORMS } from '../../../src/main/Preferences/Domain/Platform';
import * as domainSettings from '../../../src/main/Preferences/Domain/PublishingSettings';
import { PostKinds } from '../../../src/main/Publishing/Domain/PostKinds';
import { ClipSource, ClipSources } from '../../../src/main/Publishing/Domain/ClipSources';
import { StepKey } from '../../../src/main/Planning/Domain/Template/StepKey';
import { PROMOTION_PHASES as DOMAIN_PHASES } from '../../../src/main/Publishing/Domain/PromotionPhase';
import { POST_NOTES_MAX, POST_TITLE_MAX } from '../../../src/main/Publishing/Domain/PublishingConstants';
import * as seriesConstants from '../../../src/main/Publishing/Domain/SeriesConstants';
import { SERIES_STATES as DOMAIN_SERIES_STATES } from '../../../src/main/Publishing/Domain/SeriesState';
import * as seriesRules from '../../../src/renderer/vue/domain/series/rules';
import { PHASE_KINDS, POST_KINDS, PROMOTION_PHASES } from '../../../src/renderer/vue/domain/publishing/postKinds';
import * as settings from '../../../src/renderer/vue/domain/publishing/settings';
import { COVER_KINDS, FILE_KINDS, isVersioned, kindAllowed } from '../../../src/renderer/vue/domain/files/kinds';
import { MOSSYDEW_URL_MAX } from '../../../src/main/Tasks/Domain/MossyDewUrl';
import { MOSSYDEW_TOKEN_MAX } from '../../../src/main/Tasks/Domain/TaskSharing';
import { STATS_TOKEN_MAX } from '../../../src/main/Stats/Domain/StatLimits';
import * as limits from '../../../src/renderer/vue/domain/forms/limits';
import { SHOOT_KEYS } from '../../../src/renderer/vue/domain/plan/shoots';
import { CLIP_STEP_KEYS } from '../../../src/renderer/vue/domain/footage/steps';
import { PHASE_ORDER } from '../../../src/renderer/vue/domain/plan/weeks';
import { MODES, TONICS, normaliseIsrc } from '../../../src/renderer/vue/domain/songs/traits';
import { GENRE_MAX } from '../../../src/main/Catalog/Domain/ReleaseGenres';
import { CREDIT_ROLES } from '../../../src/main/Credits/Domain/CreditRole';
import { CREDITED_NAME_MAX } from '../../../src/main/Credits/Domain/CreditedName';
import { LEGAL_NAME_MAX } from '../../../src/main/Credits/Domain/LegalName';
import { SHARE_BP_TOTAL } from '../../../src/main/Credits/Domain/ShareBp';
import { CREDITS_MAX, INSTRUMENT_MAX, WRITERS_MAX } from '../../../src/main/Credits/Domain/SongCredits';
import { ARTIST_NAME_MAX, LABEL_NAME_MAX } from '../../../src/main/Preferences/Domain/ArtistIdentity';
import { LYRICS_MAX } from '../../../src/main/Studio/Domain/Lyrics';
import { SONG_LANGUAGE_CODES } from '../../../src/main/Studio/Domain/SongLanguage';
import * as domainMetadata from '../../../src/main/Studio/Domain/SongMetadata';
import { CREDIT_ROLE_ORDER } from '../../../src/renderer/vue/domain/songCredits/roles';
import { SHARE_TOTAL_BP } from '../../../src/renderer/vue/domain/songCredits/shares';
import * as releaseInfo from '../../../src/renderer/vue/domain/sheet/releaseInfo';
import { LANGUAGE_CODES } from '../../../src/renderer/vue/domain/songs/languages';
import { LyricsLint } from '../../../src/main/Distribution/Domain/LyricsLint';
import { Lyrics } from '../../../src/main/Studio/Domain/Lyrics';
import { lyricsChecks } from '../../../src/renderer/vue/domain/sheet/lyricsLint';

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
            POST_TITLE_MAX,
            POST_NOTES_MAX,
            ARTIST_NAME_MAX,
            LABEL_NAME_MAX,
            GENRE_MAX,
            VERSION_LABEL_MAX: domainMetadata.VERSION_LABEL_MAX,
            PUBLISHER_MAX: domainMetadata.PUBLISHER_MAX,
            LYRICS_MAX,
            CREDITED_NAME_MAX,
            LEGAL_NAME_MAX,
            INSTRUMENT_MAX,
            WRITERS_MAX,
            CREDITS_MAX,
            CODE_INPUT_MAX: limits.CODE_INPUT_MAX,
            MOSSYDEW_URL_MAX,
            MOSSYDEW_TOKEN_MAX,
            STATS_TOKEN_MAX,
            SERIES_NAME_MAX: seriesConstants.SERIES_NAME_MAX,
            SERIES_PREMISE_MAX: seriesConstants.SERIES_PREMISE_MAX,
            SERIES_RULES_MAX: seriesConstants.SERIES_RULES_MAX,
        });
    });

    it('the series constants and states match the domain (Y2, Y4, Y6, Y12)', () => {
        expect([...seriesRules.SERIES_STATES]).toEqual([...DOMAIN_SERIES_STATES]);
        expect([seriesRules.SERIES_EVERY_MIN, seriesRules.SERIES_EVERY_MAX, seriesRules.PILOT_EPISODES, seriesRules.READY_AHEAD]).toEqual([
            seriesConstants.SERIES_EVERY_MIN,
            seriesConstants.SERIES_EVERY_MAX,
            seriesConstants.PILOT_EPISODES,
            seriesConstants.READY_AHEAD,
        ]);
    });

    it('the lyrics checks under the song’s lyrics match LyricsLint (U11 j)', () => {
        const samples = [
            '[Chorus]\nI fall down x2\nand get up\nLouis: hey',
            'Refrain :\nTout va bien (×3)\nCouplet 2\n2x encore',
            'All good\nStill good',
            'pré-refrain\nÉlodie : oui\nmerci',
        ];
        for (const sample of samples) {
            const lyrics = Lyrics.of(sample);
            const domain = lyrics === null ? [] : LyricsLint.checks(lyrics).map((check) => ({ ...check, params: { ...check.params } }));
            expect(lyricsChecks(lyrics?.toString() ?? null), sample).toEqual(domain);
        }
    });

    it('credit roles, song languages, shares and the preview limits match the domain (U3, U8, U9)', () => {
        expect([...CREDIT_ROLE_ORDER].sort()).toEqual([...CREDIT_ROLES].sort());
        expect([...LANGUAGE_CODES]).toEqual([...SONG_LANGUAGE_CODES]);
        expect(SHARE_TOTAL_BP).toBe(SHARE_BP_TOTAL);
        expect([releaseInfo.PREVIEW_LENGTH_SECONDS, releaseInfo.PREVIEW_MIN_DURATION_SECONDS, releaseInfo.PREVIEW_START_MAX]).toEqual([
            domainMetadata.PREVIEW_LENGTH_SECONDS,
            domainMetadata.PREVIEW_MIN_DURATION_SECONDS,
            domainMetadata.PREVIEW_START_MAX,
        ]);
        for (const duration of [null, 30, 76, 77, 252]) {
            const limit = releaseInfo.previewLimit(duration);
            expect(limit.kind === 'none' ? null : limit.max, String(duration)).toBe(domainMetadata.SongMetadata.previewMax(duration));
        }
    });

    it('the kinds of video match PostKinds, with their footage sources and the by-hand flag (V7)', () => {
        expect(POST_KINDS).toEqual(PostKinds.entries().map(({ key, sources, byHand }) => ({ key, sources, byHand })));
        expect([...PROMOTION_PHASES]).toEqual([...DOMAIN_PHASES]);
        for (const phase of PROMOTION_PHASES) {
            expect([...PHASE_KINDS[phase]], phase).toEqual([...PostKinds.listOf(phase)]);
        }
    });

    it('the publishing settings ranges and platforms match the domain (A5)', () => {
        expect([...settings.PLATFORMS]).toEqual([...DOMAIN_PLATFORMS]);
        expect([
            settings.EVERY_DAYS_MIN,
            settings.EVERY_DAYS_MAX,
            settings.WEEK_POSTS_MIN,
            settings.WEEK_POSTS_MAX,
            settings.SHOOT_BATCH_MIN,
            settings.SHOOT_BATCH_MAX,
        ]).toEqual([
            domainSettings.EVERY_DAYS_MIN,
            domainSettings.EVERY_DAYS_MAX,
            domainSettings.WEEK_POSTS_MIN,
            domainSettings.WEEK_POSTS_MAX,
            domainSettings.SHOOT_BATCH_MIN,
            domainSettings.SHOOT_BATCH_MAX,
        ]);
    });

    it('components take their field limits from forms/limits, never a literal', () => {
        for (const file of filesUnder(join(RENDERER, 'vue', 'presentation', 'components'), '.vue')) {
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
        expect([...SHOOT_KEYS]).toEqual([...DOMAIN_SHOOT_KEYS]);
        for (const raw of ['FR-X20-26-12345', 'frx 20 2612345', ' gb-abc-26-00001 ']) {
            expect(normaliseIsrc(raw)).toBe(Isrc.of(raw).toString());
        }
    });

    it('the steps that hold clips are the steps ClipSources reads as footage (J2)', () => {
        const domain = Object.values(StepKey).filter((key) => ClipSources.ofStep(key) !== ClipSource.Other);
        expect([...CLIP_STEP_KEYS].sort()).toEqual([...domain].sort());
    });

    it('the window background before the page paints is the paper and sleeve tokens', () => {
        const appearance = readFileSync(
            new URL('../../../src/main/Shared/Presentation/Native/ElectronAppearance.ts', import.meta.url),
            'utf8',
        );
        const tokens = readFileSync(join(RENDERER, 'styles', 'tokens.css'), 'utf8');
        const light = /light: '(#[0-9a-f]{6})'/u.exec(appearance)?.[1];
        const dark = /dark: '(#[0-9a-f]{6})'/u.exec(appearance)?.[1];
        expect(light).toBe(/--proof-white: (#[0-9a-f]{6});/u.exec(tokens)?.[1]);
        expect(dark).toBe(/--sleeve-black: (#[0-9a-f]{6});/u.exec(tokens)?.[1]);
    });
});
