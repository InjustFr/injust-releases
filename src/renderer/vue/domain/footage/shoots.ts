import type { FootageShootView } from '../../../../contract/views';

const FILMING = ['video_shoot', 'post_release_shoot'];

export function isMainShoot(shoot: Pick<FootageShootView, 'step' | 'clips'>): boolean {
    return shoot.clips > 0 || (FILMING.includes(shoot.step.templateKey) && shoot.step.status !== 'skipped');
}

export function shootRows(shoots: readonly FootageShootView[], all: boolean): { shown: FootageShootView[]; hidden: number } {
    const main = shoots.filter(isMainShoot);
    return all ? { shown: [...shoots], hidden: 0 } : { shown: main, hidden: shoots.length - main.length };
}
