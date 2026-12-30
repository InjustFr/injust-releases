<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ContributorsView, ContributorView, SettingsView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import FormField from '../ui/FormField.vue';
import RowMenu from '../ui/RowMenu.vue';
import TextInput from '../ui/TextInput.vue';
import { useApi } from '../../../application/useApi';
import { useConfirm } from '../../../application/useConfirm';
import { useContextMenu } from '../../../application/useContextMenu';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useToast } from '../../../application/useToast';
import { ARTIST_NAME_MAX, LABEL_NAME_MAX } from '../../../domain/forms/limits';
import type { MenuEntry } from '../../../domain/ui/menu';

const props = defineProps<{ settings: SettingsView }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const confirm = useConfirm();
const route = useRoute();
const dialogs = useSheetDialogs();
const contextMenu = useContextMenu();

const people = ref<ContributorsView | null>(null);
void api.load('list-contributors', {}, people).catch(() => undefined);

const artistName = ref(props.settings.artist.artistName ?? '');
const labelName = ref(props.settings.artist.labelName ?? '');
const fields = useFieldErrors<'artistName' | 'labelName'>(() => null);

watch(
    () => props.settings.artist,
    (artist) => {
        const active = document.activeElement?.getAttribute('data-field');
        if (active !== 'artistName') {
            artistName.value = artist.artistName ?? '';
        }
        if (active !== 'labelName') {
            labelName.value = artist.labelName ?? '';
        }
    },
);

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

async function saveIdentity(): Promise<void> {
    const before = props.settings.artist;
    const next = { artistName: blankToNull(artistName.value), labelName: blankToNull(labelName.value) };
    if (next.artistName === before.artistName && next.labelName === before.labelName) {
        return;
    }
    fields.clear();
    try {
        await api.change('edit-artist-identity', next);
        toast.success(t('sheet.toast.artist'), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('edit-artist-identity', { artistName: before.artistName, labelName: before.labelName })
                    .then(() => undefined)
                    .catch((error: unknown) => {
                        toast.failure(error, t('common.unexpected'));
                    }),
        });
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    }
}

async function remove(person: ContributorView): Promise<void> {
    const confirmed = await confirm.ask({
        title: t('songCredits.confirm.delete.title', { name: person.creditedName }),
        body: t('songCredits.confirm.delete.body', { name: person.creditedName }),
        action: t('songCredits.confirm.delete.confirm'),
        danger: true,
    });
    if (!confirmed) {
        return;
    }
    try {
        await api.change('delete-contributor', { id: person.id });
        toast.success(t('songCredits.contributor.toast.deleted', { name: person.creditedName }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('create-contributor', {
                        id: person.id,
                        creditedName: person.creditedName,
                        legalName: person.legalName,
                        isSelf: person.isSelf,
                        sacemMember: person.sacemMember,
                        ipi: person.ipi,
                        coad: person.coad,
                    })
                    .then(() => undefined)
                    .catch((error: unknown) => {
                        toast.failure(error, t('common.unexpected'));
                    }),
        });
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

const menuFor = (person: ContributorView): MenuEntry[] => [
    { id: 'edit-contributor', label: t('songCredits.contributor.edit'), run: () => void dialogs.contributor(person) },
    { id: 'delete-contributor', label: t('songCredits.contributor.delete'), danger: true, run: () => void remove(person) },
];

const facts = (person: ContributorView): string =>
    [person.isSelf ? t('sheet.settings.you') : null, person.sacemMember ? t('sheet.settings.member') : null]
        .filter((part): part is string => part !== null)
        .join(', ');

onMounted(() => {
    if (route.hash === '#artist') {
        void nextTick(() => {
            const section = document.getElementById('artist');
            section?.scrollIntoView({ block: 'start' });
            section?.querySelector<HTMLElement>('[data-field="artistName"]')?.focus({ preventScroll: true });
        });
    }
});
</script>

<template>
    <section id="artist" class="settings-artist" aria-labelledby="settings-artist">
        <h2 id="settings-artist" class="settings-artist__label">{{ t('sheet.settings.title') }}</h2>
        <div class="settings-artist__control">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('sheet.settings.artistName')"
                :error="fields.of('artistName')"
                :hint="t('sheet.settings.artistHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="artistName"
                    data-field="artistName"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="ARTIST_NAME_MAX"
                    @blur="saveIdentity"
                    @keydown.enter="saveIdentity"
                />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('sheet.settings.label')"
                :error="fields.of('labelName')"
                :hint="t('sheet.settings.labelHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="labelName"
                    data-field="labelName"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="LABEL_NAME_MAX"
                    @blur="saveIdentity"
                    @keydown.enter="saveIdentity"
                />
            </FormField>
            <h3 class="settings-artist__people">{{ t('sheet.settings.people') }}</h3>
            <p v-if="people !== null && people.contributors.length === 0" class="settings-artist__notes">
                {{ t('sheet.settings.peopleEmpty') }}
            </p>
            <ul v-else-if="people !== null" class="settings-artist__list">
                <li
                    v-for="person in people.contributors"
                    :key="person.id"
                    class="settings-artist__person"
                    data-person-row
                    @contextmenu="contextMenu.open($event, menuFor(person))"
                >
                    <span class="settings-artist__name">{{ person.creditedName }}</span>
                    <span class="settings-artist__facts">{{ facts(person) }}</span>
                    <span class="settings-artist__songs tnum">{{ t('sheet.settings.songs', { n: person.songs }, person.songs) }}</span>
                    <RowMenu :items="menuFor(person)" :label="t('songCredits.personMenu', { name: person.creditedName })" />
                </li>
            </ul>
            <BaseButton size="compact" @click="dialogs.contributor(null)">{{ t('sheet.settings.addPerson') }}</BaseButton>
        </div>
    </section>
</template>

<style scoped>
.settings-artist {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-5) 0 var(--space-4);
    border-top: var(--rule) solid var(--color-rule);
}

.settings-artist__label {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.settings-artist__control {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-4);
    min-width: 0;
}

.settings-artist__control > :deep(.button) {
    align-self: flex-start;
}

.settings-artist__people {
    margin-top: var(--space-2);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.settings-artist__notes {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
}

.settings-artist__list {
    display: flex;
    flex-direction: column;
    border-top: var(--rule) solid var(--color-rule);
}

.settings-artist__person {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto 2rem;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    min-height: var(--row-min);
    border-bottom: var(--rule) solid var(--color-rule);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.settings-artist__name {
    min-width: 0;
    font-weight: 500;
    overflow-wrap: anywhere;
}

.settings-artist__facts,
.settings-artist__songs {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

@container main (max-width: 40rem) {
    .settings-artist {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
    }

    .settings-artist__person {
        grid-template-columns: minmax(0, 1fr) auto 2rem;
    }

    .settings-artist__facts {
        grid-column: 1;
        grid-row: 2;
    }
}
</style>
