import { pathForFile } from '../infrastructure/bridge';

export const droppedPaths = (files: readonly File[]): string[] => files.map(pathForFile).filter((path) => path !== '');
