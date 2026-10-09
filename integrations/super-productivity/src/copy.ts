export interface Copy {
    project: string;
    menu: string;
    syncNow: string;
    readAt: string;
    neverRead: string;
    unreadable: string;
    sharingOff: string;
    updatePlugin: string;
    skipAsk: string;
    skipInInjust: string;
    onlyHere: string;
    refused: string;
    projectDeleted: string;
    recreate: string;
    stop: string;
    stopped: string;
    resume: string;
    projectLabel: string;
    horizon: string;
    days7: string;
    days14: string;
    days28: string;
    everything: string;
    studio: string;
    kept: string;
    delete: string;
    refusedTitle: string;
}

export type CopyKey = keyof Copy;

export const COPY: Readonly<Record<'en' | 'fr', Copy>> = {
    en: {
        project: 'Injust',
        menu: 'Injust',
        syncNow: 'Sync now',
        readAt: 'Injust read {when}',
        neverRead: 'Injust hasn’t written its tasks yet. Switch sharing on in Injust’s Settings.',
        unreadable: 'Injust’s task file couldn’t be read. It is read again in a minute.',
        sharingOff: 'Sharing is off in Injust.',
        updatePlugin: 'Update the Injust plugin',
        skipAsk: 'Skip “{title}” in Injust too?',
        skipInInjust: 'Skip in Injust',
        onlyHere: 'Only remove it here',
        refused: 'Injust didn’t apply “{title}”. See Injust’s Settings.',
        projectDeleted: 'The Injust project was deleted.',
        recreate: 'Create the project again',
        stop: 'Stop syncing',
        stopped: 'Syncing is stopped.',
        resume: 'Resume syncing',
        projectLabel: 'Project',
        horizon: 'Create tasks for',
        days7: '7 days',
        days14: '14 days',
        days28: '28 days',
        everything: 'everything',
        studio: 'Studio stages',
        kept: 'Tasks Injust no longer tracks',
        delete: 'Delete',
        refusedTitle: 'Changes Injust didn’t apply',
    },
    fr: {
        project: 'Injust',
        menu: 'Injust',
        syncNow: 'Synchroniser maintenant',
        readAt: 'Injust lu {when}',
        neverRead: 'Injust n’a pas encore écrit ses tâches. Active le partage dans les réglages d’Injust.',
        unreadable: 'Le fichier de tâches d’Injust n’a pas pu être lu. Il est relu dans une minute.',
        sharingOff: 'Le partage est désactivé dans Injust.',
        updatePlugin: 'Mets à jour le plugin Injust',
        skipAsk: 'Ignorer aussi « {title} » dans Injust ?',
        skipInInjust: 'Ignorer dans Injust',
        onlyHere: 'La retirer seulement ici',
        refused: 'Injust n’a pas appliqué « {title} ». Vois les réglages d’Injust.',
        projectDeleted: 'Le projet Injust a été supprimé.',
        recreate: 'Recréer le projet',
        stop: 'Arrêter la synchro',
        stopped: 'La synchro est arrêtée.',
        resume: 'Reprendre la synchro',
        projectLabel: 'Projet',
        horizon: 'Créer les tâches pour',
        days7: '7 jours',
        days14: '14 jours',
        days28: '28 jours',
        everything: 'tout',
        studio: 'Étapes en studio',
        kept: 'Tâches qu’Injust ne suit plus',
        delete: 'Supprimer',
        refusedTitle: 'Changements qu’Injust n’a pas appliqués',
    },
};

export function copyFor(language: string | null | undefined): Copy {
    return language?.toLowerCase().startsWith('fr') === true ? COPY.fr : COPY.en;
}

export function fill(message: string, params: Readonly<Record<string, string>>): string {
    return message.replace(/\{(\w+)\}/gu, (whole, name: string) => params[name] ?? whole);
}
