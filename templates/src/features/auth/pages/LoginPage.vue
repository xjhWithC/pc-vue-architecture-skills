<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';

import type { AppError } from '@/api/errors';
import { useSessionStore } from '@/stores/session';
import { useTabsStore } from '@/stores/tabs';

defineOptions({ name: 'Login' });

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const tabs = useTabsStore();

const formRef = ref<FormInstance>();
const loading = ref(false);
const appTitle = import.meta.env.VITE_APP_TITLE;
const form = reactive({ account: '', password: '' });

const rules: FormRules<typeof form> = {
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

async function submit(): Promise<void> {
  if (loading.value) return;
  const instance = formRef.value;
  if (!instance) return;
  const valid = await instance
    .validate()
    .then(() => true)
    .catch(() => false);
  if (!valid) return;
  loading.value = true;
  try {
    await session.login({ account: form.account, password: form.password });
    tabs.closeAll();
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/workbench';
    await router.replace(redirect);
  } catch (error) {
    ElMessage.error((error as AppError).friendly);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login">
    <section class="login__card">
      <h1 class="login__title">{{ appTitle }}</h1>
      <p class="login__desc">请使用企业账号登录</p>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="submit">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" autocomplete="username" placeholder="工号 / 手机号" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            autocomplete="current-password"
            placeholder="请输入密码"
            @keyup.enter="submit"
          />
        </el-form-item>
        <el-button class="login__submit" type="primary" native-type="submit" :loading="loading">登录</el-button>
      </el-form>
    </section>
  </div>
</template>

<style scoped>
.login {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: var(--color-bg-page);
}

.login__card {
  width: var(--login-card-width);
  padding: var(--space-8);
  background: var(--color-bg-container);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-2);
}

.login__title {
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
}

.login__desc {
  margin: var(--space-1) 0 var(--space-6);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.login__submit {
  width: 100%;
}
</style>
