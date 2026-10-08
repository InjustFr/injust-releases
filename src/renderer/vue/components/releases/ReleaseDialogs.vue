<script setup lang="ts">
import { computed } from 'vue';
import ChangeTypeDialog from './ChangeTypeDialog.vue';
import NewReleaseDialog from './NewReleaseDialog.vue';
import RescheduleDialog from './RescheduleDialog.vue';
import { useReleaseDialogs } from '../../composables/useReleaseDialogs';

const { state } = useReleaseDialogs();

const creating = computed({
    get: () => state.creating,
    set: (value: boolean) => {
        state.creating = value;
    },
});
</script>

<template>
    <NewReleaseDialog v-model:open="creating" />
    <RescheduleDialog :release="state.rescheduling" @close="state.rescheduling = null" />
    <ChangeTypeDialog :release="state.retyping" @close="state.retyping = null" />
</template>
