import type { FileLink } from '../../Domain/Library/FileLink';
import { ClipSources, type ClipFacts } from '../../Domain/Publishing/ClipSources';
import { NotAVideo } from '../../Domain/Publishing/Exception/NotAVideo';
import type { PickedPost } from '../../Domain/Publishing/ClipState';
import type { PostKey } from '../../Domain/Publishing/PostKey';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../Domain/Shared/Id';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { linkName, type FootageViews } from './FootageViews';

export interface VideoClip {
    readonly link: FileLink;
    readonly facts: ClipFacts;
}

export const ClipLinks = {
    video(index: CatalogIndex, linkId: Id<'FileLink'>): VideoClip {
        const link = index.link(linkId);
        if (link === null) {
            throw new NotFound(NotFoundSubject.Clip, linkId);
        }
        const facts = index.clipFacts().find((candidate) => candidate.linkId === linkId) ?? null;
        if (facts === null || !ClipSources.isVideo(link)) {
            throw new NotAVideo(linkName(link));
        }
        return { link, facts };
    },

    post(footage: FootageViews, key: PostKey): PickedPost {
        const target = footage.target(key);
        if (target === null) {
            throw new NotFound(NotFoundSubject.Post, key.toString());
        }
        return target;
    },
};
