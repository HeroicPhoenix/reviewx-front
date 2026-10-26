<script setup lang="ts">
import { ICP_FOOTER_VISIBLE, ICP_TEXT, ICP_URL, PSB_FOOTER_VISIBLE, PSB_TEXT, PSB_URL } from '@/config/runtime'
import psbBadge from '@/assets/psb-badge.png'
</script>

<template>
  <footer v-if="(ICP_FOOTER_VISIBLE && ICP_TEXT) || (PSB_FOOTER_VISIBLE && PSB_TEXT)" class="icp-footer" aria-label="网站备案信息">
    <a v-if="ICP_FOOTER_VISIBLE && ICP_TEXT" :href="ICP_URL" target="_blank" rel="noopener noreferrer">
      {{ ICP_TEXT }}
    </a>
    <a v-if="PSB_FOOTER_VISIBLE && PSB_TEXT" :href="PSB_URL" target="_blank" rel="noopener noreferrer">
      <img class="psb-badge" :src="psbBadge" alt="" aria-hidden="true" width="14" height="14" />
      <span>{{ PSB_TEXT }}</span>
    </a>
  </footer>
</template>
