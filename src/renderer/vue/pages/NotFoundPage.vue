<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';

const { t } = useI18n();
const router = useRouter();
</script>

<template>
    <div class="not-found">
        <PageHeader :title="t('notFound.title')" :lede="t('notFound.lede')" />
        <BaseButton variant="primary" @click="router.push('/next')">{{ t('notFound.back') }}</BaseButton>
    </div>
</template>

<style scoped>
.not-found {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-5);
}
</style>
