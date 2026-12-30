<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { linkUrl } from '../../../domain/files/mediaUrl';

defineProps<{ linkId: string; name: string }>();

const { t } = useI18n();
</script>

<template>
    <PopoverRoot>
        <PopoverTrigger class="file-preview__trigger" :aria-label="t('files.preview', { name })">
            <img class="file-preview__thumb" :src="linkUrl(linkId)" alt="" />
        </PopoverTrigger>
        <PopoverPortal>
            <PopoverContent class="file-preview" side="right" align="start" :side-offset="8" :collision-padding="16">
                <img class="file-preview__image" :src="linkUrl(linkId)" :alt="name" />
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
</template>

<style scoped>
.file-preview__trigger {
    display: inline-flex;
    padding: 0;
    border: none;
    background: none;
    cursor: zoom-in;
}

.file-preview__thumb {
    width: 2rem;
    height: 2rem;
    object-fit: cover;
    outline: var(--rule) solid var(--color-art-edge);
}
</style>

<style>
.file-preview {
    z-index: var(--z-popover);
    padding: var(--space-3);
    border-radius: var(--radius-overlay);
    background: var(--color-band);
    box-shadow: var(--shadow-overlay);
}

.file-preview__image {
    display: block;
    width: min(24rem, calc(100vw - 6rem));
    height: min(24rem, calc(100vh - 6rem));
    object-fit: contain;
}
</style>
