<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ClipView, FootageView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import ClipFacts from './ClipFacts.vue';
import { initialPicks, pickedElsewhere, pickGroups } from '../../../domain/footage/pick';
import { moveBetweenChecks } from '../../ui/roving';
import { useApi } from '../../../application/useApi';
import { useClipActions } from '../../../application/useClipActions';
import { useClipSource } from '../../../application/useClipSource';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { kindNameKey } from '../../../domain/publishing/kinds';

type Fold = 'other' | 'any' | 'unsorted';

const { t } = useI18n();
const api = useApi();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const format = useDayFormat();
const sourceOf = useClipSource();

const footage = ref<FootageView | null>(null);
const chosen = ref<string[]>([]);
const previous = ref<string[]>([]);
const unfolded = ref(new Set<Fold>());
const saving = ref(false);
const error = ref<string | null>(null);

const picking = computed(() => dialogs.state.picking);
const open = computed({
    get: () => picking.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.picking = null;
        }
    },
});

watch(picking, async (current) => {
    error.value = null;
    footage.value = null;
    unfolded.value = new Set();
    if (current === null) {
        return;
    }
    try {
        const view = await api.get('show-footage', {});
        if (dialogs.state.picking !== current) {
            return;
        }
        footage.value = view;
        previous.value = initialPicks(view.clips, current.target.key);
        chosen.value = [...previous.value];
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    }
});

const groups = computed(() =>
    footage.value === null || picking.value === null ? null : pickGroups(footage.value.clips, picking.value.target),
);

const title = computed(() => {
    const current = picking.value;
    if (current === null) {
        return '';
    }
    const kind = t(kindNameKey(current.target.kind));
    const day = format.value.dayYear(current.day);
    return current.target.song === null
        ? t('footage.pick.titleNoSong', { kind, day })
        : t('footage.pick.title', { kind, song: current.target.song.title, day });
});

const folds = computed(() => {
    const current = groups.value;
    const song = picking.value?.target.song ?? null;
    if (current === null) {
        return [];
    }
    return [
        { key: 'other' as const, title: song === null ? '' : t('footage.pick.otherKinds', { song: song.title }), clips: current.other },
        { key: 'any' as const, title: t('footage.pick.anySong'), clips: current.any },
        { key: 'unsorted' as const, title: t('footage.pick.unsorted'), clips: current.unsorted },
    ].filter((fold) => fold.clips.length > 0);
});

const disabled = (clip: ClipView): boolean => picking.value !== null && pickedElsewhere(clip, picking.value.target.key);

function toggle(clip: ClipView, value: boolean): void {
    const id = clip.link.id;
    chosen.value = value ? [...chosen.value.filter((entry) => entry !== id), id] : chosen.value.filter((entry) => entry !== id);
}

function unfold(key: Fold): void {
    const next = new Set(unfolded.value);
    if (next.has(key)) {
        next.delete(key);
    } else {
        next.add(key);
    }
    unfolded.value = next;
}

const unchanged = computed(() => chosen.value.length === previous.value.length && chosen.value.every((id) => previous.value.includes(id)));

async function submit(): Promise<void> {
    const current = picking.value;
    if (current === null || saving.value) {
        return;
    }
    if (unchanged.value) {
        dialogs.state.picking = null;
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.setPostClips(current.target.key, chosen.value, previous.value);
        dialogs.state.picking = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="sheet" :title="title">
        <div class="pick-clips" @keydown="moveBetweenChecks">
            <template v-if="groups !== null">
                <section class="pick-clips__group" :aria-label="t('footage.pick.ready')">
                    <h3 class="pick-clips__title">{{ t('footage.pick.ready') }}</h3>
                    <p v-if="groups.ready.length === 0" class="pick-clips__note">{{ t('footage.pick.nothing') }}</p>
                    <ul v-else class="pick-clips__rows" role="list">
                        <li v-for="clip in groups.ready" :key="clip.link.id" class="pick-clips__row">
                            <span class="pick-clips__main">
                                <BaseCheckbox
                                    class="pick-clips__check"
                                    :model-value="chosen.includes(clip.link.id)"
                                    :label="actions.nameOf(clip)"
                                    :disabled="disabled(clip)"
                                    @update:model-value="toggle(clip, $event)"
                                />
                                <span class="pick-clips__meta">
                                    <ClipFacts :probe="clip.probe" :missing="clip.link.missing" />
                                    <span v-if="disabled(clip) && clip.pickedFor !== null" class="pick-clips__elsewhere">{{
                                        t('footage.pick.pickedElsewhere', { day: format.dayYear(clip.pickedFor.day) })
                                    }}</span>
                                    <span v-else-if="sourceOf(clip) !== null" class="pick-clips__source">{{ sourceOf(clip) }}</span>
                                </span>
                            </span>
                            <span class="pick-clips__open">
                                <BaseButton v-if="!clip.link.missing" size="compact" variant="ghost" @click="actions.open(clip.link.id)">{{
                                    t('common.open')
                                }}</BaseButton>
                            </span>
                        </li>
                    </ul>
                </section>
                <section v-for="fold in folds" :key="fold.key" class="pick-clips__group" :aria-label="fold.title">
                    <div class="pick-clips__fold">
                        <h3 class="pick-clips__title">
                            {{ fold.title }} <span class="pick-clips__count tnum">({{ format.number(fold.clips.length) }})</span>
                        </h3>
                        <BaseButton size="compact" variant="ghost" :aria-expanded="unfolded.has(fold.key)" @click="unfold(fold.key)">{{
                            unfolded.has(fold.key) ? t('common.hide') : t('common.show')
                        }}</BaseButton>
                    </div>
                    <ul v-if="unfolded.has(fold.key)" class="pick-clips__rows" role="list">
                        <li v-for="clip in fold.clips" :key="clip.link.id" class="pick-clips__row">
                            <span class="pick-clips__main">
                                <BaseCheckbox
                                    class="pick-clips__check"
                                    :model-value="chosen.includes(clip.link.id)"
                                    :label="actions.nameOf(clip)"
                                    :disabled="disabled(clip)"
                                    @update:model-value="toggle(clip, $event)"
                                />
                                <span class="pick-clips__meta">
                                    <ClipFacts :probe="clip.probe" :missing="clip.link.missing" />
                                    <span v-if="clip.kind !== null" class="pick-clips__source">{{ t(`postKinds.${clip.kind}.name`) }}</span>
                                    <span v-if="disabled(clip) && clip.pickedFor !== null" class="pick-clips__elsewhere">{{
                                        t('footage.pick.pickedElsewhere', { day: format.dayYear(clip.pickedFor.day) })
                                    }}</span>
                                </span>
                            </span>
                            <span class="pick-clips__open">
                                <BaseButton v-if="!clip.link.missing" size="compact" variant="ghost" @click="actions.open(clip.link.id)">{{
                                    t('common.open')
                                }}</BaseButton>
                            </span>
                        </li>
                    </ul>
                </section>
                <p class="pick-clips__note">{{ t('footage.pick.usedHidden') }}</p>
            </template>
            <p v-if="error !== null" class="pick-clips__error" role="alert">{{ error }}</p>
        </div>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" :loading="saving" :disabled="groups === null" @click="submit">{{
                chosen.length === 0 && previous.length > 0
                    ? t('footage.pick.clear')
                    : t('footage.pick.submit', { n: chosen.length }, chosen.length)
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.pick-clips {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.pick-clips__group {
    display: flex;
    flex-direction: column;
}

.pick-clips__fold {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.pick-clips__title {
    padding-bottom: var(--space-1);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.pick-clips__count {
    color: var(--color-muted);
    font-weight: 400;
}

.pick-clips__rows {
    display: flex;
    flex-direction: column;
}

.pick-clips__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0 var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-1) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.pick-clips__main {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.pick-clips__check {
    min-width: 0;
    overflow-wrap: anywhere;
}

.pick-clips__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    padding-left: calc(1rem + var(--space-2));
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.pick-clips__note {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.pick-clips__error {
    color: var(--color-late);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
