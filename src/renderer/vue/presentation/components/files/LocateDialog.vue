<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { FileLinkView, LocateView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import { crumbs } from '../../../domain/files/fileActions';
import { relinkSiblings } from '../../../domain/files/relinkSiblings';
import { fileSize } from '../../../domain/files/size';
import { localToday } from '../../../domain/dates/days';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useLocate } from '../../../application/useLocate';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const locate = useLocate();

const view = ref<LocateView | null>(null);
const scanning = ref(false);
const chosen = ref<string | null>(null);
const saving = ref(false);

const link = computed(() => locate.state.link);
const open = computed({
    get: () => link.value !== null,
    set: (value: boolean) => {
        if (!value) {
            locate.close();
        }
    },
});

const folder = computed(() => (link.value === null ? '' : crumbs(link.value).slice(0, -1).join(' › ')));
const root = computed(() => link.value?.root?.name ?? folder.value);

watch(link, async (current) => {
    view.value = null;
    chosen.value = null;
    if (current === null) {
        return;
    }
    scanning.value = true;
    try {
        const found = await api.get('locate-missing-file', { linkId: current.id });
        if (locate.state.link?.id === current.id) {
            view.value = found;
            chosen.value = found.candidates.length === 1 ? (found.candidates[0]?.path ?? null) : null;
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    } finally {
        scanning.value = false;
    }
});

const sizeText = (bytes: number): string => {
    const size = fileSize(bytes);
    return t(size.key, { n: format.value.number(size.value, size.digits) });
};

const candidateMeta = (candidate: LocateView['candidates'][number]): string =>
    t('files.locateDialog.meta', {
        size: sizeText(candidate.sizeBytes),
        dayYear: format.value.dayYear(localToday(new Date(candidate.modifiedAt))),
    });

function offerSiblings(fixed: FileLinkView, path: string, visible: readonly FileLinkView[]): void {
    const siblings = relinkSiblings(fixed, path, visible);
    if (siblings.length === 0) {
        toast.success(t('files.locateDialog.fixed'));
        return;
    }
    toast.success(`${t('files.locateDialog.fixed')} ${t('files.siblings.offer', { n: siblings.length }, siblings.length)}`, {
        label: t('files.siblings.action', { n: siblings.length }, siblings.length),
        run: async () => {
            let relinked = 0;
            let missed: string | null = null;
            for (const sibling of siblings) {
                try {
                    await api.change('relink-file', { linkId: sibling.linkId, path: sibling.path });
                    relinked += 1;
                } catch {
                    missed ??= sibling.name;
                }
            }
            if (missed === null) {
                toast.success(t('files.siblings.done', { n: relinked }, relinked));
            } else {
                toast.info(t('files.siblings.partial', { n: relinked, name: missed }));
            }
        },
    });
}

async function relink(path: string): Promise<void> {
    const current = link.value;
    if (current === null || saving.value) {
        return;
    }
    const visible = [...locate.state.visible];
    saving.value = true;
    try {
        await api.change('relink-file', { linkId: current.id, path });
        locate.close();
        offerSiblings(current, path, visible);
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    } finally {
        saving.value = false;
    }
}

async function chooseYourself(): Promise<void> {
    try {
        const picked = await api.act('choose-paths', { purpose: 'relink' });
        const path = picked.paths[0];
        if (!picked.canceled && path !== undefined) {
            await relink(path);
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="sheet" :title="link === null ? '' : t('files.locateDialog.title', { name: link.name })">
        <div v-if="link !== null" class="locate">
            <p class="locate__was">{{ t('files.locateDialog.wasAt', { folder }) }}</p>
            <p v-if="scanning" class="locate__status" role="status">{{ t('files.locateDialog.looking', { root }) }}</p>
            <template v-else-if="view !== null">
                <p v-if="view.candidates.length === 0" class="locate__status">
                    {{ t('files.locateDialog.none', { name: link.name, root }) }}
                </p>
                <RadioGroupRoot v-else v-model="chosen" class="locate__list" :aria-label="t('files.locateDialog.candidates')">
                    <label v-for="candidate in view.candidates" :key="candidate.path" class="locate__row">
                        <RadioGroupItem :value="candidate.path" class="locate__radio"
                            ><RadioGroupIndicator class="locate__dot"
                        /></RadioGroupItem>
                        <span class="locate__body">
                            <span class="locate__path">{{ candidate.displayPath }}</span>
                            <span class="locate__meta tnum">{{ candidateMeta(candidate) }}</span>
                        </span>
                    </label>
                </RadioGroupRoot>
                <p v-if="view.truncated" class="locate__meta">{{ t('files.locateDialog.truncated') }}</p>
            </template>
        </div>
        <template #aside>
            <BaseButton variant="ghost" @click="chooseYourself">{{ t('files.locateDialog.choose') }}</BaseButton>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" :loading="saving" :disabled="chosen === null" @click="chosen !== null && relink(chosen)">{{
                t('files.locateDialog.use')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.locate {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.locate__was,
.locate__status {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.locate__status {
    color: var(--color-muted);
}

.locate__list {
    display: flex;
    flex-direction: column;
}

.locate__row {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr);
    align-items: start;
    gap: var(--space-3);
    padding: var(--space-2) 0;
}

.locate__row + .locate__row {
    border-top: var(--rule) solid var(--color-rule);
}

.locate__radio {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    margin-top: 0.125rem;
    padding: 0;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-sound);
    background: transparent;
}

.locate__radio[data-state='checked'] {
    border-color: var(--color-ink);
}

.locate__dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: var(--radius-sound);
    background: var(--color-ink);
}

.locate__body {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.locate__path {
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.locate__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
