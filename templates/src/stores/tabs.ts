import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export interface TabItem {
  /** 唯一键：用 fullPath（同一路由不同 query / 参数必须是两个标签） */
  path: string;
  fullPath: string;
  title: string;
  /** keep-alive 的 include 用的是**组件名**，必须与路由 name 一致 */
  name: string;
  affix: boolean;
  /** 是否进入 keep-alive 缓存：由 route.meta.keepAlive 决定，缺省不缓存 */
  cache: boolean;
}

/** 缓存上限：keep-alive 不设上限 = 内存随操作单调增长（真实事故：开一天吃掉 1.2G） */
const MAX_CACHED = 12;

export const useTabsStore = defineStore('tabs', () => {
  const tabs = ref<TabItem[]>([]);
  const cachedViews = ref<string[]>([]);

  const activePath = computed(() => tabs.value[tabs.value.length - 1]?.path ?? '');

  function open(item: TabItem): void {
    const existing = tabs.value.find((tab) => tab.fullPath === item.fullPath);
    if (existing) {
      existing.title = item.title;
      existing.cache = existing.cache || item.cache;
    } else {
      tabs.value.push(item);
    }
    /* 只有声明了 keepAlive 的路由才进缓存；否则「表单页不缓存」这类意图会被无差别覆盖 */
    const shouldCache = item.cache || existing?.cache === true;
    if (shouldCache && !cachedViews.value.includes(item.name)) cachedViews.value.push(item.name);

    /* LRU：超出上限时淘汰最久未用（保留 affix 固定标签），并同步移出 keep-alive include */
    while (tabs.value.length > MAX_CACHED) {
      const index = tabs.value.findIndex((tab) => !tab.affix);
      if (index < 0) break;
      const [removed] = tabs.value.splice(index, 1);
      if (removed && !tabs.value.some((tab) => tab.name === removed.name && tab.cache)) {
        cachedViews.value = cachedViews.value.filter((name) => name !== removed.name);
      }
    }
  }

  function close(path: string): void {
    const index = tabs.value.findIndex((tab) => tab.path === path);
    if (index < 0) return;
    const [removed] = tabs.value.splice(index, 1);
    if (removed && !tabs.value.some((tab) => tab.name === removed.name)) {
      cachedViews.value = cachedViews.value.filter((name) => name !== removed.name);
    }
  }

  function closeOthers(path: string): void {
    tabs.value = tabs.value.filter((tab) => tab.affix || tab.path === path);
    cachedViews.value = tabs.value.filter((tab) => tab.cache).map((tab) => tab.name);
  }

  function closeAll(): void {
    tabs.value = tabs.value.filter((tab) => tab.affix);
    cachedViews.value = tabs.value.filter((tab) => tab.cache).map((tab) => tab.name);
  }

  return { tabs, cachedViews, activePath, open, close, closeOthers, closeAll, maxCached: MAX_CACHED };
});
