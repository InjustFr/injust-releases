import { InvalidPromotion } from './InvalidPromotion';

export class ShelvedSongNotPromotable extends InvalidPromotion {
    constructor(song: string) {
        super('promotion.song_shelved', { song });
    }
}
