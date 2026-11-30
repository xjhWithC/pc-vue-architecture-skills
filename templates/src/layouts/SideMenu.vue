<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { dynamicRoutes } from '@/router/routes';
import { useAppStore } from '@/stores/app';
import { useSessionStore } from '@/stores/session';

const app = useAppStore();
const session = useSessionStore();
const route = useRoute();
const appTitle = import.meta.env.VITE_APP_TITLE;

/* 菜单只渲染"有权限且标了 menu"的路由：这是权限双闸的第一闸（菜单 + 路由） */
const items = computed(() =>
  dynamicRoutes
    .filter((record) => record.meta?.menu && session.hasPerm(record.meta?.perm as string | undefined))
    .map((record) => ({
      index: `/${String(record.path)}`,
      title: String(record.meta?.title ?? ''),
    })),
);
</script>

<template>
  <div class="menu">
    <div class="menu__brand" :class="{ 'is-collapsed': app.sidebarCollapsed }">
      <span v-if="!app.sidebarCollapsed">{{ appTitle }}</span>
      <span v-else aria-hidden="true">PC</span>
    </div>
    <el-menu
      :default-active="route.path"
      :collapse="app.sidebarCollapsed"
      :collapse-transition="false"
      router
      class="menu__list"
    >
      <el-menu-item v-for="item in items" :key="item.index" :index="item.index">
        {{ item.title }}
      </el-menu-item>
    </el-menu>
  </div>
</template>

<style scoped>
.menu {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-bg-container);
  border-right: var(--border-width) solid var(--color-border);
}

.menu__brand {
  display: flex;
  align-items: center;
  height: var(--layout-header-height);
  padding: 0 var(--space-4);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--color-brand);
  background: var(--color-bg-accent-soft);
  border-bottom: var(--border-width) solid var(--color-border);
  white-space: nowrap;
  overflow: hidden;
}

.menu__brand.is-collapsed {
  justify-content: center;
  padding: 0;
}

.menu__list {
  flex: 1;
  border-right: 0;
  overflow-y: auto;
}
</style>
