import type { Directive } from 'vue';

import { useSessionStore } from '@/stores/session';

/**
 * v-permission="'example:write'" —— 无权限时把元素从 DOM 移除。
 * 注意：这只是体验优化。**任何人都能改前端**，后端必须独立校验同一个权限码。
 * 用移除而不是 v-if：避免"先渲染再消失"的闪烁，也避免在模板里堆 hasPerm 判断。
 */
export const permission: Directive<HTMLElement, string> = {
  mounted(el, binding) {
    const session = useSessionStore();
    if (binding.value && !session.hasPerm(binding.value)) {
      el.parentNode?.removeChild(el);
    }
  },
};
