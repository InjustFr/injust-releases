<script setup lang="ts">
import AddPostDialog from './AddPostDialog.vue';
import EditPostDialog from './EditPostDialog.vue';
import MarkShootDialog from './MarkShootDialog.vue';
import MovePostDialog from './MovePostDialog.vue';
import PromoteDialog from './PromoteDialog.vue';
import ReplaceSeriesDialog from './ReplaceSeriesDialog.vue';
import StopPromotionDialog from './StopPromotionDialog.vue';
import SwapPostDialog from './SwapPostDialog.vue';
</script>

<template>
    <EditPostDialog />
    <AddPostDialog />
    <MovePostDialog />
    <SwapPostDialog />
    <ReplaceSeriesDialog />
    <PromoteDialog />
    <StopPromotionDialog />
    <MarkShootDialog />
</template>
