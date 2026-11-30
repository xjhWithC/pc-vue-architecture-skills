<script setup lang="ts">
import { useRouter } from 'vue-router';

import { useTabsStore, type TabItem } from '@/stores/tabs';

const tabs = useTabsStore();
const router = useRouter();

function current(): string {
  return router.currentRoute.value.fullPath;
}

async function go(tab: TabItem): Promise<void> {
  if (tab.fullPath === current()) return;
  await router.push(tab.fullPath);
}

async function close(tab: TabItem): Promise<void> {
  const isActive = tab.fullPath === current();
  const rest = tabs.tabs.filter((item) => item.fullPath !== tab.fullPath);
  tabs.close(tab.path);
  if (isActive) {
    const next = rest[rest.length - 1];
    await router.push(next ? next.fullPath : '/');
  }
}
</script>

<template>
  <nav class="tabs" aria-label="已打开的页面">
    <div
      v-for="tab in tabs.tabs"
      :key="tab.fullPath"
      class="tabs__item"
      :class="{ 'is-active': tab.fullPath === current() }"
    >
      <button type="button" class="tabs__label" @click="go(tab)">{{ tab.title }}</button>
      <button
        v-if="!tab.affix"
        type="button"
        class="tabs__close"
        :aria-label="`关闭 ${tab.title}`"
        @click="close(tab)"
      >
        ×
      </button>
    </div>
  </nav>
</template>

<style scoped>
.tabs {
  display: flex;
  align-items: stretch;
  height: var(--layout-tabs-height);
  padding: 0 var(--space-2);
  overflow-x: auto;
  background: var(--color-bg-container);
  border-bottom: var(--border-width) solid var(--color-border);
}

.tabs__item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: 0 var(--space-3);
  border-right: var(--border-width) solid var(--color-divider);
  font-size: var(--font-size-sm);
  color: var(--color-text-regular);
  white-space: nowrap;
}

.tabs__item.is-active {
  color: var(--color-brand);
  /* 选中标记用金色：与主色分工，红色表示"可点/主操作"，金色表示"当前所在" */
  box-shadow: inset 0 calc(var(--border-width-strong) * -1) 0 0 var(--color-accent);
}

.tabs__label {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.tabs__close {
  padding: 0 var(--space-1);
  border: 0;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
  line-height: var(--line-height-tight);
  cursor: pointer;
}

.tabs__close:hover {
  color: var(--color-danger);
}
</style>
