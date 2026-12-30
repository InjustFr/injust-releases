<script setup lang="ts">
import ClipImportDialog from './ClipImportDialog.vue';
import ClipTargetDialog from './ClipTargetDialog.vue';
import MarkUsedDialog from './MarkUsedDialog.vue';
import PickClipDialog from './PickClipDialog.vue';
import PickPostDialog from './PickPostDialog.vue';
import TagClipDialog from './TagClipDialog.vue';
</script>

<template>
    <TagClipDialog />
    <MarkUsedDialog />
    <PickClipDialog />
    <PickPostDialog />
    <ClipTargetDialog />
    <ClipImportDialog />
</template>
