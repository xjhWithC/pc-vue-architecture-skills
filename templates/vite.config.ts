import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    // base 只写这一处：部署子路径改 .env，不要在命令行再传 --base（两处会打架）
    base: env.VITE_BASE || '/',
    plugins: [vue()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5180,
      strictPort: true,
      proxy: {
        // 开发期同源：避免 CORS 与 Cookie 跨域，生产由 Nginx 反代同一路径
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://127.0.0.1:8080',
          changeOrigin: true,
        },
      },
    },
    build: {
      // PC 端最低内核由团队定；chrome100 覆盖 2022 年后的 Chromium 系
      target: 'chrome100',
      sourcemap: mode !== 'production',
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          // 框架与 UI 库分开：它们几乎不变，可以长缓存；业务 chunk 每次发版才变
          manualChunks: {
            'vendor-vue': ['vue', 'vue-router', 'pinia'],
            'vendor-element': ['element-plus'],
          },
        },
      },
    },
  };
});
