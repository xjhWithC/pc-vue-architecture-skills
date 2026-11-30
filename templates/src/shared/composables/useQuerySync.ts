import { reactive, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export type QueryState = Record<string, string | number | undefined>;

/**
 * 筛选条件 ↔ URL query 双向同步。
 * 为什么必须做：PC 用户的"刷新 / 分享链接 / 后退"是常态；筛选条件不落 URL 就会出现
 * 「刷新回到第 1 页」「发给同事打开是空列表」「后退回不到刚才的位置」这三类投诉。
 */
export function useQuerySync(defaults: QueryState) {
  const route = useRoute();
  const router = useRouter();
  const state = reactive<QueryState>({ ...defaults });

  function readFromRoute(): void {
    for (const key of Object.keys(defaults)) {
      const raw = route.query[key];
      const fallback = defaults[key];
      if (typeof fallback === 'number') {
        const parsed = typeof raw === 'string' ? Number(raw) : Number.NaN;
        state[key] = Number.isFinite(parsed) ? parsed : fallback;
      } else {
        state[key] = typeof raw === 'string' ? raw : fallback;
      }
    }
  }

  watch(() => route.query, readFromRoute, { immediate: true });

  /** 把当前筛选写回 URL；与默认值相同的项不写（URL 短、可读、可分享） */
  function commit(): void {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(state)) {
      if (value === undefined || value === '' || value === defaults[key]) continue;
      query[key] = String(value);
    }
    void router.replace({ query });
  }

  return { state, commit };
}
