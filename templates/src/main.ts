import { createPinia } from 'pinia';
import { createApp } from 'vue';

import ElementPlus from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';

// 顺序有讲究：token 先注入，组件库 CSS 再用适配层覆盖；
// 反过来写会出现"改了 token 但组件没变"的假象。
import '@/theme/tokens.css';
import '@/theme/base.css';
import '@/theme/element-adapter.css';

import { configureAuth } from '@/api/runtime';
import { permission } from '@/shared/directives/permission';
import { useSessionStore } from '@/stores/session';

import App from './App.vue';
import { createAppRouter } from './router';

async function bootstrap(): Promise<void> {
  const app = createApp(App);

  const pinia = createPinia();
  app.use(pinia);

  // 装配层把“会话实现”注入基础层：基础层不认识 store，
  // `api ↔ stores` 才不会形成环（见 api/runtime.ts 与 check_deps 的 D1）。
  const session = useSessionStore(pinia);
  configureAuth({
    getToken: () => session.token,
    ensureFresh: () => session.refreshOnce(),
    onExpired: () => {
      session.reset();
      window.dispatchEvent(new CustomEvent('app:auth-expired'));
    },
  });

  app.directive('permission', permission);
  app.use(ElementPlus, { locale: zhCn });

  const router = createAppRouter();
  app.use(router);

  // 必须先等首个路由解析完再挂载：否则首帧会闪一下 404 / 登录页
  await router.isReady();
  app.mount('#app');
}

void bootstrap();
