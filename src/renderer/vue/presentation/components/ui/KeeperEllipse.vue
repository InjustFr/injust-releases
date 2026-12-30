<template>
    <svg class="keeper-ellipse" viewBox="0 0 40 24" preserveAspectRatio="none" aria-hidden="true">
        <path
            d="M21 2.5C32 1.5 39 6.5 38.5 12.5C38 19 28.5 22.5 18.5 22C8.5 21.5 1.5 17 2 11C2.5 5.5 10 2 23.5 3.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
        />
    </svg>
</template>

<style scoped>
.keeper-ellipse {
    position: absolute;
    inset: -0.3125rem -0.4375rem;
    width: calc(100% + 0.875rem);
    height: calc(100% + 0.625rem);
    overflow: visible;
    color: var(--color-ink);
    pointer-events: none;
}
</style>
