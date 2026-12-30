<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Plus, X } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { ContributorsView, CreditRole, SongDetailView, SongsView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseCombobox from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FieldError from '../ui/FieldError.vue';
import IconButton from '../ui/IconButton.vue';
import TextInput from '../ui/TextInput.vue';
import CreditSelfDialog from './CreditSelfDialog.vue';
import PersonPicker from './PersonPicker.vue';
import { ApiError } from '../../../domain/errors/ApiError';
import { useApi } from '../../../application/useApi';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useToast } from '../../../application/useToast';
import { CREDITS_MAX, INSTRUMENT_MAX, WRITERS_MAX } from '../../../domain/forms/limits';
import {
    addSelf,
    draftKey,
    draftOf,
    requestOf,
    sharesSet,
    viewRequest,
    type CreditDraft,
    type CreditsDraft,
    type SelfRole,
    type WriterDraft,
} from '../../../domain/songCredits/draft';
import { CREDIT_ROLE_ORDER, INSTRUMENT_KEYS } from '../../../domain/songCredits/roles';
import { formatShare, sharesFor, shareTotal } from '../../../domain/songCredits/shares';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useSheetDialogs();
const formId = useId();

const song = ref<SongDetailView | null>(null);
const people = ref<ContributorsView | null>(null);
const songs = ref<SongsView | null>(null);
const artistName = ref<string | null>(null);
const writers = ref<WriterDraft[]>([]);
const credits = ref<CreditDraft[]>([]);
const setShares = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const sharesError = ref<string | null>(null);
const notice = ref<string | null>(null);
const selfOpen = ref(false);
const sameAs = ref<string | null>(null);

const target = computed(() => dialogs.state.credits);
const open = computed({
    get: () => target.value !== null && song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.credits = null;
        }
    },
});

function fill(draft: CreditsDraft): void {
    writers.value = draft.writers;
    credits.value = draft.credits;
}

watch(
    target,
    (current) => {
        error.value = null;
        sharesError.value = null;
        notice.value = null;
        sameAs.value = null;
        song.value = null;
        if (current === null) {
            return;
        }
        void api.load('list-contributors', {}, people).catch(() => undefined);
        void api.load('list-songs', {}, songs).catch(() => undefined);
        api.get('show-settings', {})
            .then((settings) => {
                artistName.value = settings.artist.artistName;
            })
            .catch(() => undefined);
        api.get('show-song', { id: current.songId })
            .then((loaded) => {
                if (dialogs.state.credits === current) {
                    fill(draftOf(loaded.credits));
                    setShares.value = sharesSet(loaded.credits);
                    song.value = loaded;
                }
            })
            .catch((failure: unknown) => {
                dialogs.state.credits = null;
                toast.failure(failure, t('common.unexpected'));
            });
    },
    { immediate: true },
);

const contributors = computed(() => people.value?.contributors ?? []);
const self = computed(() => contributors.value.find((person) => person.isSelf) ?? null);
const instrumental = computed(() => song.value?.metadata.instrumental ?? false);
const nameOf = (id: string | null): string => contributors.value.find((person) => person.id === id)?.creditedName ?? '';

const roleOptions = computed<SelectOption<CreditRole>[]>(() =>
    CREDIT_ROLE_ORDER.map((role) => ({ value: role, label: t(`songCredits.role.${role}`) })),
);
const instrumentOptions = computed(() =>
    INSTRUMENT_KEYS.map((key) => {
        const label = t(`songCredits.instruments.${key}`);
        return { value: label, label };
    }),
);
const instrumentCustom = (text: string): string => text;

const total = computed(() => shareTotal(writers.value.map((writer) => writer.share)));
const totalText = computed(() => {
    const value = formatShare(total.value.bp);
    return total.value.complete || !total.value.any
        ? t('songCredits.total', { total: value })
        : t('songCredits.totalOff', { total: value });
});

const sameAsOptions = computed(() =>
    (songs.value?.songs ?? [])
        .filter((candidate) => candidate.id !== song.value?.id)
        .map((candidate) => ({ value: candidate.id, label: candidate.title })),
);

function addWriter(): void {
    if (writers.value.length < WRITERS_MAX) {
        writers.value = [...writers.value, { key: draftKey(), contributorId: null, lyrics: !instrumental.value, music: true, share: '' }];
    }
}

function addCredit(): void {
    if (credits.value.length < CREDITS_MAX) {
        credits.value = [...credits.value, { key: draftKey(), contributorId: null, role: 'producer', instrument: '' }];
    }
}

function removeWriter(key: number): void {
    writers.value = writers.value.filter((writer) => writer.key !== key);
}

function removeCredit(key: number): void {
    credits.value = credits.value.filter((credit) => credit.key !== key);
}

function applySelf(selfId: string, roles: SelfRole[]): void {
    fill(
        addSelf(
            { writers: writers.value, credits: credits.value },
            selfId,
            roles,
            (key) => t(`songCredits.instruments.${key}`),
            instrumental.value,
        ),
    );
}

watch(sameAs, (id) => {
    if (id === null) {
        return;
    }
    const title = sameAsOptions.value.find((option) => option.value === id)?.label ?? '';
    sameAs.value = null;
    api.get('show-song', { id })
        .then((other) => {
            if (other.credits.writers.length === 0 && other.credits.credits.length === 0) {
                notice.value = t('songCredits.sameAsNone', { song: title });
                return;
            }
            fill(draftOf(other.credits));
            setShares.value = sharesSet(other.credits);
            notice.value = t('songCredits.sameAsDone', { song: title });
        })
        .catch((failure: unknown) => {
            toast.failure(failure, t('common.unexpected'));
        });
});

async function save(): Promise<void> {
    const current = song.value;
    if (current === null || saving.value) {
        return;
    }
    error.value = null;
    sharesError.value = null;
    const shares = sharesFor(
        writers.value.map((writer) => writer.share),
        setShares.value,
    );
    if (shares === 'invalid') {
        sharesError.value = t('songCredits.shareInvalid');
        return;
    }
    saving.value = true;
    const before = viewRequest(current.credits);
    try {
        await api.change('set-song-credits', {
            songId: current.id,
            ...requestOf({ writers: writers.value, credits: credits.value }, shares),
        });
        dialogs.state.credits = null;
        toast.success(t('songCredits.toast.saved', { song: current.title }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('set-song-credits', { songId: current.id, ...before })
                    .then(() => undefined)
                    .catch((failure: unknown) => {
                        toast.failure(failure, t('common.unexpected'));
                    }),
        });
    } catch (failure) {
        const message = failure instanceof Error ? failure.message : t('common.unexpected');
        if (failure instanceof ApiError && failure.type === 'credits.shares_not_100') {
            sharesError.value = message;
        } else {
            error.value = message;
        }
    } finally {
        saving.value = false;
    }
}

const shareLabel = (writer: WriterDraft): string => t('songCredits.shareOf', { name: nameOf(writer.contributorId) });
const removeLabel = (id: string | null): string =>
    id === null ? t('songCredits.remove') : t('songCredits.removeOf', { name: nameOf(id) });
</script>

<template>
    <BaseModal v-model:open="open" width="large" :title="t('songCredits.title', { song: song?.title ?? '' })">
        <form :id="formId" class="credits-dialog" novalidate @submit.prevent="save">
            <section class="credits-dialog__section" :aria-label="t('songCredits.writers')">
                <h3 class="credits-dialog__heading">{{ t('songCredits.writers') }}</h3>
                <ul v-if="writers.length > 0" class="credits-dialog__rows">
                    <li v-for="writer in writers" :key="writer.key" class="credits-dialog__row credits-dialog__row--writer" data-writer-row>
                        <div class="credits-dialog__person">
                            <PersonPicker v-model="writer.contributorId" :contributors="contributors" :label="t('songCredits.person')" />
                        </div>
                        <div class="credits-dialog__roles">
                            <BaseCheckbox
                                v-model="writer.lyrics"
                                :label="t('songCredits.lyrics')"
                                :disabled="instrumental && !writer.lyrics"
                            />
                            <BaseCheckbox v-model="writer.music" :label="t('songCredits.music')" />
                        </div>
                        <div v-if="setShares" class="credits-dialog__share">
                            <TextInput
                                v-model="writer.share"
                                inputmode="numeric"
                                :label="shareLabel(writer)"
                                :invalid="sharesError !== null"
                                placeholder="100.00"
                            />
                            <span aria-hidden="true">%</span>
                        </div>
                        <span class="credits-dialog__remove"
                            ><IconButton :icon="X" :label="removeLabel(writer.contributorId)" @click="removeWriter(writer.key)"
                        /></span>
                    </li>
                </ul>
                <div class="credits-dialog__line">
                    <BaseButton size="compact" variant="ghost" :disabled="writers.length >= WRITERS_MAX" @click="addWriter">
                        <Plus class="credits-dialog__plus" aria-hidden="true" />{{ t('songCredits.addWriter') }}
                    </BaseButton>
                    <p v-if="setShares && writers.length > 0" class="credits-dialog__total tnum" aria-live="polite">{{ totalText }}</p>
                </div>
                <FieldError v-if="sharesError !== null">{{ sharesError }}</FieldError>
                <BaseCheckbox v-model="setShares" :label="t('songCredits.setShares')" />
            </section>
            <section class="credits-dialog__section" :aria-label="t('songCredits.others')">
                <h3 class="credits-dialog__heading">{{ t('songCredits.others') }}</h3>
                <ul v-if="credits.length > 0" class="credits-dialog__rows">
                    <li v-for="credit in credits" :key="credit.key" class="credits-dialog__row" data-credit-row>
                        <div class="credits-dialog__person">
                            <PersonPicker v-model="credit.contributorId" :contributors="contributors" :label="t('songCredits.person')" />
                        </div>
                        <div class="credits-dialog__role">
                            <BaseSelect v-model="credit.role" :options="roleOptions" :label="t('songCredits.role.label')" />
                        </div>
                        <div class="credits-dialog__instrument">
                            <BaseCombobox
                                v-if="credit.role === 'performer'"
                                :model-value="credit.instrument === '' ? null : credit.instrument"
                                :options="instrumentOptions"
                                :label="t('songCredits.instrument')"
                                :placeholder="t('songCredits.instrument')"
                                :maxlength="INSTRUMENT_MAX"
                                :custom="instrumentCustom"
                                @update:model-value="credit.instrument = $event ?? ''"
                            />
                        </div>
                        <span class="credits-dialog__remove"
                            ><IconButton :icon="X" :label="removeLabel(credit.contributorId)" @click="removeCredit(credit.key)"
                        /></span>
                    </li>
                </ul>
                <div class="credits-dialog__line">
                    <BaseButton size="compact" variant="ghost" :disabled="credits.length >= CREDITS_MAX" @click="addCredit">
                        <Plus class="credits-dialog__plus" aria-hidden="true" />{{ t('songCredits.addCredit') }}
                    </BaseButton>
                </div>
            </section>
            <p v-if="notice !== null" class="credits-dialog__notice" role="status">{{ notice }}</p>
            <FieldError v-if="error !== null">{{ error }}</FieldError>
        </form>
        <template #aside>
            <BaseButton size="compact" @click="selfOpen = true">{{ t('songCredits.self') }}</BaseButton>
            <div class="credits-dialog__same">
                <BaseCombobox
                    v-model="sameAs"
                    :options="sameAsOptions"
                    :label="t('songCredits.sameAs')"
                    :placeholder="t('songCredits.sameAs')"
                />
            </div>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('common.save') }}</BaseButton>
        </template>
    </BaseModal>
    <CreditSelfDialog v-model:open="selfOpen" :self="self" :artist-name="artistName" :instrumental="instrumental" @apply="applySelf" />
</template>

<style scoped>
.credits-dialog {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.credits-dialog__section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.credits-dialog__heading {
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.credits-dialog__rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.credits-dialog__row {
    display: grid;
    grid-template-areas: 'person role instrument remove';
    grid-template-columns: minmax(12rem, 1.4fr) minmax(10rem, 1fr) minmax(8rem, 1fr) 2rem;
    align-items: center;
    gap: var(--space-2) var(--space-3);
}

.credits-dialog__row--writer {
    grid-template-areas: 'person roles share remove';
    grid-template-columns: minmax(12rem, 1.4fr) auto 7.5rem 2rem;
}

.credits-dialog__person {
    grid-area: person;
    min-width: 0;
}

.credits-dialog__role {
    grid-area: role;
    min-width: 0;
}

.credits-dialog__remove {
    grid-area: remove;
}

.credits-dialog__roles {
    grid-area: roles;
    display: flex;
    gap: var(--space-3);
}

.credits-dialog__share {
    grid-area: share;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    font: 400 var(--text-ui) / 1 var(--font-sleeve);
}

.credits-dialog__share :deep(input) {
    text-align: right;
    font-variant-numeric: tabular-nums;
}

.credits-dialog__instrument {
    grid-area: instrument;
    min-width: 0;
}

.credits-dialog__row :deep(.select) {
    width: 100%;
    min-width: 0;
}

.credits-dialog__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
}

.credits-dialog__plus {
    width: 0.875rem;
    height: 0.875rem;
}

.credits-dialog__total {
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
}

.credits-dialog__notice {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.credits-dialog__same {
    width: 13rem;
}

@media (max-width: 50rem) {
    .credits-dialog__row {
        grid-template-areas:
            'person person remove'
            'role instrument .';
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 2rem;
    }

    .credits-dialog__row--writer {
        grid-template-areas:
            'person person remove'
            'roles share .';
        grid-template-columns: minmax(0, 1fr) 7.5rem 2rem;
    }
}
</style>
