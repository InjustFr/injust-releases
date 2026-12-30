<script setup lang="ts">
import { computed } from 'vue';
import ChangeTypeDialog from './ChangeTypeDialog.vue';
import EditReleaseDialog from './EditReleaseDialog.vue';
import NewReleaseDialog from './NewReleaseDialog.vue';
import RescheduleDialog from './RescheduleDialog.vue';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';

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
    <EditReleaseDialog :target="state.editing" @close="state.editing = null" />
</template>
