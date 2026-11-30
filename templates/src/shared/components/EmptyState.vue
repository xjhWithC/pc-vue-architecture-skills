<script setup lang="ts">
defineProps<{ title: string; desc?: string; retryText?: string }>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <div class="empty" role="status">
    <p class="empty__title">{{ title }}</p>
    <p v-if="desc" class="empty__desc">{{ desc }}</p>
    <el-button v-if="retryText" size="small" @click="$emit('retry')">{{ retryText }}</el-button>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-12) var(--space-4);
  color: var(--color-text-secondary);
}

.empty__title {
  color: var(--color-text-regular);
  font-size: var(--font-size-lg);
}

.empty__desc {
  font-size: var(--font-size-sm);
}
</style>
