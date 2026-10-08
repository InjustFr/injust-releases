<script setup lang="ts">
withDefaults(defineProps<{ ink: number; final?: boolean; size?: 'display' | 'title' | 'lead' | 'text'; as?: string }>(), {
    final: false,
    size: 'text',
    as: 'span',
});
</script>

<template>
    <component :is="as" :class="['ink', { 'ink--final': final, 'ink--text': size === 'text' }]" :style="{ '--ink': ink }"
        ><slot
    /></component>
</template>
