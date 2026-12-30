<script setup lang="ts">
import ContributorDialog from '../songCredits/ContributorDialog.vue';
import CreditsDialog from '../songCredits/CreditsDialog.vue';
import DeclareDialog from './DeclareDialog.vue';
import GenresDialog from './GenresDialog.vue';
import ReleaseInfoDialog from './ReleaseInfoDialog.vue';
</script>

<template>
    <ReleaseInfoDialog />
    <CreditsDialog />
    <GenresDialog />
    <DeclareDialog />
    <ContributorDialog />
</template>
