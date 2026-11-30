<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAppStore, type Density } from '@/stores/app';
import { useSessionStore } from '@/stores/session';
import { useTabsStore } from '@/stores/tabs';

import SideMenu from './SideMenu.vue';
import TabsBar from './TabsBar.vue';

const app = useAppStore();
const session = useSessionStore();
const tabs = useTabsStore();
const route = useRoute();
const router = useRouter();

const crumbs = computed(() =>
  route.matched
    .filter((record) => typeof record.meta.title === 'string')
    .map((record) => ({ path: record.path, title: String(record.meta.title) })),
);

const density = computed({
  get: () => app.density,
  set: (next: Density) => app.setDensity(next),
});

/* 标签页跟随路由：唯一键用 fullPath（同路由不同参数 = 两个标签） */
watch(
  () => route.fullPath,
  () => {
    const title = route.meta.title;
    if (typeof title !== 'string' || route.meta.public) return;
    tabs.open({
      path: route.fullPath,
      fullPath: route.fullPath,
      title,
      name: String(route.name ?? ''),
      affix: Boolean(route.meta.affix),
      cache: route.meta.keepAlive === true,
    });
  },
  { immediate: true },
);

function onAuthExpired(): void {
  session.reset();
  tabs.closeAll();
  void router.replace({ path: '/login', query: { redirect: route.fullPath } });
}

onMounted(() => {
  app.applyTheme();
  app.applyDensity();
  window.addEventListener('app:auth-expired', onAuthExpired);
});

onBeforeUnmount(() => {
  window.removeEventListener('app:auth-expired', onAuthExpired);
});

async function logout(): Promise<void> {
  await session.logout();
  tabs.closeAll();
  await router.replace('/login');
}
</script>

<template>
  <div class="shell">
    <aside class="shell__sider" :class="{ 'is-collapsed': app.sidebarCollapsed }">
      <SideMenu />
    </aside>

    <div class="shell__main">
      <header class="shell__header">
        <button type="button" class="shell__icon-btn" aria-label="折叠或展开侧栏" @click="app.toggleSidebar()">
          ☰
        </button>
        <el-breadcrumb separator="/" class="shell__crumb">
          <el-breadcrumb-item v-for="item in crumbs" :key="item.path">{{ item.title }}</el-breadcrumb-item>
        </el-breadcrumb>

        <div class="shell__actions">
          <el-select v-model="density" size="small" aria-label="界面密度" class="shell__density">
            <el-option label="紧凑" value="compact" />
            <el-option label="默认" value="default" />
            <el-option label="宽松" value="comfortable" />
          </el-select>
          <button type="button" class="shell__icon-btn" @click="app.toggleTheme()">
            {{ app.theme === 'dark' ? '浅色' : '暗色' }}
          </button>
          <el-dropdown>
            <button type="button" class="shell__icon-btn">{{ session.displayName }}</button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <TabsBar />

      <main class="shell__content">
        <RouterView v-slot="{ Component }">
          <!-- include 用组件名：页面必须 defineOptions({ name }) 且与路由 name 一致 -->
          <!-- max 按实例数兜底：同名多参数路由（/detail/1…N）的实例不会被 include 裁掉 -->
          <KeepAlive :include="tabs.cachedViews" :max="tabs.maxCached">
            <component :is="Component" :key="route.path" />
          </KeepAlive>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  height: 100%;
  overflow: hidden;
}

.shell__sider {
  flex: 0 0 var(--layout-sider-width);
  transition: flex-basis var(--duration-base) var(--easing-standard);
}

.shell__sider.is-collapsed {
  flex-basis: var(--layout-sider-collapsed-width);
}

.shell__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.shell__header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  height: var(--layout-header-height);
  padding: 0 var(--space-4);
  background: var(--color-bg-container);
  border-bottom: var(--border-width) solid var(--color-border);
}

.shell__icon-btn {
  padding: var(--space-1) var(--space-2);
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-regular);
  font: inherit;
  cursor: pointer;
}

.shell__icon-btn:hover {
  background: var(--color-bg-hover);
  border-color: var(--color-border);
}

.shell__crumb {
  flex: 1;
  min-width: 0;
}

.shell__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.shell__density {
  width: var(--control-width-select);
}

.shell__content {
  flex: 1;
  padding: var(--layout-content-padding);
  overflow: auto;
}

.shell__content > :deep(*) {
  max-width: var(--layout-content-max-width);
  margin: 0 auto;
}
</style>
