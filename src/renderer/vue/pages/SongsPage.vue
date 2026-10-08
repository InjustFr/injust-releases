<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import PageHeader from '../components/ui/PageHeader.vue';

const { t } = useI18n();
</script>

<template>
    <div class="songs-page">
        <PageHeader :title="t('songs.title')" />
    </div>
</template>
