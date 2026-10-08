<script setup lang="ts">
import { computed } from 'vue';
import AddSongDialog from './AddSongDialog.vue';
import { useSongDialogs } from '../../composables/useSongDialogs';

const { state } = useSongDialogs();

const adding = computed({
    get: () => state.adding,
    set: (value: boolean) => {
        state.adding = value;
    },
});
</script>

<template>
    <AddSongDialog v-model:open="adding" />
</template>
