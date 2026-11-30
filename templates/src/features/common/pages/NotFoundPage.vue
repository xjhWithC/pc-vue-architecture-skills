<script setup lang="ts">
import { useRouter } from 'vue-router';

defineOptions({ name: 'NotFound' });

const router = useRouter();

function goHome(): void {
  void router.replace('/');
}
</script>

<template>
  <div class="hint" role="status">
    <p class="hint__code">404</p>
    <p class="hint__desc">页面不存在或已被移除。</p>
    <el-button type="primary" @click="goHome">回到首页</el-button>
  </div>
</template>

<style scoped>
.hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  height: 100%;
  color: var(--color-text-secondary);
}

.hint__code {
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
}

.hint__desc {
  font-size: var(--font-size-sm);
}
</style>
