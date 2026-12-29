<script setup lang="ts">
import type { Component } from 'vue';
import { CirclePlay, ExternalLink, Smartphone } from '@lucide/vue';
import github from 'simple-icons/icons/github.svg?raw';
import gitlab from 'simple-icons/icons/gitlab.svg?raw';

/** Où mène un lien, d'après son adresse : un dépôt, une vidéo, une application, ou un autre site. Lucide n'a pas de logos de marques. */
const props = defineProps<{ url: string }>();
const BRANDS: Record<string, string> = { 'github.com': github, 'gitlab.com': gitlab };
const ICONS: Record<string, Component> = { 'youtu.be': CirclePlay, 'play.google.com': Smartphone };
const host = new URL(props.url).host;
const path = / d="([^"]+)"/.exec(BRANDS[host] ?? '')?.[1];
</script>

<template>
  <svg v-if="path" class="brand" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path :d="path" /></svg>
  <component :is="ICONS[host] ?? ExternalLink" v-else />
</template>
