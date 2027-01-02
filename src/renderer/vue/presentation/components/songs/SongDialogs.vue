<script setup lang="ts">
import { computed } from 'vue';
import AddSongDialog from './AddSongDialog.vue';
import AddToReleaseDialog from './AddToReleaseDialog.vue';
import MakeSingleDialog from './MakeSingleDialog.vue';
import SongEditor from './SongEditor.vue';
import { useSongDialogs } from '../../../application/useSongDialogs';

const { state } = useSongDialogs();

const adding = computed({
    get: () => state.adding,
    set: (value: boolean) => {
        state.adding = value;
    },
});
</script>

<template>
    <AddSongDialog v-model:open="adding" :initial-title="state.title" />
    <AddToReleaseDialog />
    <MakeSingleDialog />
    <SongEditor />
</template>
