import { InvalidPlatforms } from './Exception/InvalidPlatforms';
import { isPlatform, Platform, PLATFORMS } from './Platform';

export class PostPlatforms {
    private constructor(private readonly list: readonly Platform[]) {}

    static of(raw: readonly string[]): PostPlatforms {
        if (raw.length === 0 || raw.length > PLATFORMS.length || new Set(raw).size !== raw.length) {
            throw new InvalidPlatforms();
        }
        const platforms = raw.map((value) => {
            if (!isPlatform(value)) {
                throw new InvalidPlatforms();
            }
            return value;
        });
        return new PostPlatforms(platforms);
    }

    static defaults(): PostPlatforms {
        return new PostPlatforms([Platform.Instagram, Platform.TikTok, Platform.YoutubeShorts]);
    }

    all(): readonly Platform[] {
        return this.list;
    }

    first(): Platform {
        return this.list[0] ?? Platform.Instagram;
    }

    others(): readonly Platform[] {
        return this.list.slice(1);
    }

    toString(): string {
        return this.list.join(',');
    }
}
