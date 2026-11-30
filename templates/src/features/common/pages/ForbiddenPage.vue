<script setup lang="ts">
import { useRouter } from 'vue-router';

defineOptions({ name: 'Forbidden' });

const router = useRouter();

function goHome(): void {
  void router.replace('/');
}
</script>

<template>
  <div class="hint" role="alert">
    <p class="hint__code">403</p>
    <p class="hint__desc">当前账号没有访问该页面的权限，请联系管理员分配。</p>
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
