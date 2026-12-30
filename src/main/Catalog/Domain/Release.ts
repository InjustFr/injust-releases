import { FileKind } from '../../Library/Domain/FileKind';
import { FileType } from '../../Library/Domain/FileType';
import { LinkTargetType } from '../../Library/Domain/LinkTarget';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { OptionalText } from '../../Shared/Domain/OptionalText';
import { Title } from '../../Shared/Domain/Title';
import type { CoverCandidate } from './CoverCandidate';
import { CoverMustBeAnImage } from './Exception/CoverMustBeAnImage';
import { CoverNotLinkedToRelease } from './Exception/CoverNotLinkedToRelease';
import { EmptyReleaseTitle } from './Exception/EmptyReleaseTitle';
import { OnlySinglesHaveParents } from './Exception/OnlySinglesHaveParents';
import { ReleaseNotOut } from './Exception/ReleaseNotOut';
import { SingleParentMustBeEpOrAlbum } from './Exception/SingleParentMustBeEpOrAlbum';
import { SongAlreadyOnRelease } from './Exception/SongAlreadyOnRelease';
import { SongNotOnRelease } from './Exception/SongNotOnRelease';
import { TracklistMismatch } from './Exception/TracklistMismatch';
import { ReleaseGenres } from './ReleaseGenres';
import type { ReleaseTone } from './ReleaseTone';
import { ReleaseType, ReleaseTypes } from './ReleaseType';
import type { Track } from './Track';
import type { TrackSong } from './TrackSong';
import type { Upc } from './Upc';

export const RELEASE_TITLE_MAX = 120;
export const RELEASE_NOTES_MAX = 5000;

export const COVER_KINDS: readonly FileKind[] = [FileKind.Artwork, FileKind.Visual];

export interface ReleaseData {
    id: Id<'Release'>;
    title: string;
    type: ReleaseType;
    releaseOn: Day | null;
    parentId: Id<'Release'> | null;
    tone: ReleaseTone;
    upc: Upc | null;
    coverLinkId: Id<'FileLink'> | null;
    notes: string | null;
    genres: ReleaseGenres;
    celebratedAt: Instant | null;
    createdAt: Instant;
    updatedAt: Instant;
    tracks: Track[];
}

type ReleaseFields = Omit<ReleaseData, 'tracks'>;

const renumber = (tracks: readonly Track[]): Track[] => tracks.map((track, index) => ({ ...track, position: index + 1 }));

export class Release {
    private constructor(
        private fields: ReleaseFields,
        private trackList: readonly Track[],
    ) {}

    static create(id: Id<'Release'>, title: string, type: ReleaseType, releaseOn: Day | null, tone: ReleaseTone, now: Instant): Release {
        return new Release(
            {
                id,
                title: Release.normalizedTitle(title),
                type,
                releaseOn,
                parentId: null,
                tone,
                upc: null,
                coverLinkId: null,
                notes: null,
                genres: ReleaseGenres.none(),
                celebratedAt: null,
                createdAt: now,
                updatedAt: now,
            },
            [],
        );
    }

    static restore(data: ReleaseData): Release {
        const { tracks, ...fields } = data;
        return new Release({ ...fields }, renumber([...tracks].sort((a, b) => a.position - b.position)));
    }

    toState(): ReleaseData {
        return { ...this.fields, tracks: this.trackList.map((track) => ({ ...track })) };
    }

    id(): Id<'Release'> {
        return this.fields.id;
    }

    title(): string {
        return this.fields.title;
    }

    type(): ReleaseType {
        return this.fields.type;
    }

    releaseOn(): Day | null {
        return this.fields.releaseOn;
    }

    parentId(): Id<'Release'> | null {
        return this.fields.parentId;
    }

    tone(): ReleaseTone {
        return this.fields.tone;
    }

    upc(): Upc | null {
        return this.fields.upc;
    }

    coverLinkId(): Id<'FileLink'> | null {
        return this.fields.coverLinkId;
    }

    notes(): string | null {
        return this.fields.notes;
    }

    genres(): ReleaseGenres {
        return this.fields.genres;
    }

    classify(genres: ReleaseGenres, now: Instant): void {
        this.fields = { ...this.fields, genres, updatedAt: now };
    }

    celebratedAt(): Instant | null {
        return this.fields.celebratedAt;
    }

    createdAt(): Instant {
        return this.fields.createdAt;
    }

    updatedAt(): Instant {
        return this.fields.updatedAt;
    }

    tracks(): readonly Track[] {
        return this.trackList;
    }

    songIds(): Id<'Song'>[] {
        return this.trackList.map((track) => track.songId);
    }

    firstSongId(): Id<'Song'> | null {
        return this.trackList[0]?.songId ?? null;
    }

    hasSong(songId: Id<'Song'>): boolean {
        return this.trackList.some((track) => track.songId === songId);
    }

    isSingle(): boolean {
        return this.fields.type === ReleaseType.Single;
    }

    isOut(today: Day): boolean {
        return this.fields.releaseOn !== null && !this.fields.releaseOn.isAfter(today);
    }

    daysToGo(today: Day): number | null {
        return this.fields.releaseOn === null ? null : today.daysUntil(this.fields.releaseOn);
    }

    rename(title: string, now: Instant): void {
        this.fields = { ...this.fields, title: Release.normalizedTitle(title), updatedAt: now };
    }

    describe(notes: string | null, now: Instant): void {
        this.fields = { ...this.fields, notes: OptionalText.of(notes, RELEASE_NOTES_MAX), updatedAt: now };
    }

    tag(upc: Upc | null, now: Instant): void {
        this.fields = { ...this.fields, upc, updatedAt: now };
    }

    paint(tone: ReleaseTone, now: Instant): void {
        this.fields = { ...this.fields, tone, updatedAt: now };
    }

    reschedule(releaseOn: Day | null, today: Day, now: Instant): void {
        const upcoming = releaseOn?.isAfter(today) === true;
        this.fields = {
            ...this.fields,
            releaseOn,
            celebratedAt: upcoming ? null : this.fields.celebratedAt,
            updatedAt: now,
        };
    }

    retype(type: ReleaseType, now: Instant): void {
        if (this.fields.parentId !== null && type !== ReleaseType.Single) {
            throw new OnlySinglesHaveParents();
        }
        this.fields = { ...this.fields, type, updatedAt: now };
    }

    attachTo(parent: Release, now: Instant): void {
        if (!this.isSingle()) {
            throw new OnlySinglesHaveParents();
        }
        if (!ReleaseTypes.canHaveSingles(parent.type())) {
            throw new SingleParentMustBeEpOrAlbum(parent.title());
        }
        this.fields = { ...this.fields, parentId: parent.id(), updatedAt: now };
    }

    detach(now: Instant): void {
        if (this.fields.parentId !== null) {
            this.fields = { ...this.fields, parentId: null, updatedAt: now };
        }
    }

    addTrack(song: TrackSong, now: Instant, position: number | null = null): void {
        if (this.hasSong(song.id())) {
            throw new SongAlreadyOnRelease(song.title());
        }
        const at = position === null ? this.trackList.length : Math.min(Math.max(position - 1, 0), this.trackList.length);
        const next = [...this.trackList];
        next.splice(at, 0, { songId: song.id(), position: at + 1, addedAt: now });
        this.trackList = renumber(next);
        this.touch(now);
    }

    removeTrack(song: TrackSong, now: Instant): void {
        if (!this.hasSong(song.id())) {
            throw new SongNotOnRelease(song.title());
        }
        this.trackList = renumber(this.trackList.filter((track) => track.songId !== song.id()));
        this.touch(now);
    }

    reorderTracks(songIds: readonly Id<'Song'>[], now: Instant): void {
        const bySong = new Map(this.trackList.map((track) => [track.songId, track]));
        const ordered = songIds.flatMap((songId) => {
            const track = bySong.get(songId);
            return track === undefined ? [] : [track];
        });
        if (songIds.length !== bySong.size || new Set(songIds).size !== songIds.length || ordered.length !== bySong.size) {
            throw new TracklistMismatch();
        }
        this.trackList = renumber(ordered);
        this.touch(now);
    }

    static canBeCover(link: CoverCandidate): boolean {
        return COVER_KINDS.includes(link.kind()) && link.fileType() === FileType.Image;
    }

    chooseCover(link: CoverCandidate | null, now: Instant): void {
        if (link !== null) {
            const target = link.target();
            if (target.type !== LinkTargetType.Release || target.id !== this.fields.id) {
                throw new CoverNotLinkedToRelease();
            }
            if (!Release.canBeCover(link)) {
                throw new CoverMustBeAnImage();
            }
        }
        this.fields = { ...this.fields, coverLinkId: link === null ? null : link.id(), updatedAt: now };
    }

    recheckCover(link: CoverCandidate, now: Instant): boolean {
        if (this.fields.coverLinkId !== link.id() || Release.canBeCover(link)) {
            return false;
        }
        this.chooseCover(null, now);
        return true;
    }

    celebrate(today: Day, now: Instant): void {
        if (!this.isOut(today)) {
            throw new ReleaseNotOut(this.fields.title);
        }
        if (this.fields.celebratedAt === null) {
            this.fields = { ...this.fields, celebratedAt: now, updatedAt: now };
        }
    }

    private touch(now: Instant): void {
        this.fields = { ...this.fields, updatedAt: now };
    }

    private static normalizedTitle(raw: string): string {
        const title = Title.normalize(raw, RELEASE_TITLE_MAX);
        if (title === '') {
            throw new EmptyReleaseTitle();
        }
        return title;
    }
}
