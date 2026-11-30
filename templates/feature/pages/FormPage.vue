<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';

import type { AppError } from '@/api/errors';
import PageContainer from '@/shared/components/PageContainer.vue';

import { fetch__PASCAL__, save__PASCAL__ } from '../api';
import type { __PASCAL__Form } from '../types';

defineOptions({ name: '__PASCAL__Form' });

const route = useRoute();
const router = useRouter();
const id = computed(() => String(route.params.id ?? ''));
const isCreate = computed(() => id.value === 'new');

const formRef = ref<FormInstance>();
const submitting = ref(false);
const initializing = ref(true);
const dirty = ref(false);

const form = reactive<__PASCAL__Form>({ code: '', name: '', status: 'enabled', remark: '' });

const rules: FormRules<__PASCAL__Form> = {
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
};

/* 脏检查：离开前必须确认，否则一次误点就丢掉整张表单 */
watch(
  form,
  () => {
    if (!initializing.value) dirty.value = true;
  },
  { deep: true },
);

onMounted(async () => {
  try {
    if (!isCreate.value) {
      const detail = await fetch__PASCAL__(id.value);
      form.code = detail.code;
      form.name = detail.name;
      form.status = detail.status;
    }
  } catch (error) {
    ElMessage.error((error as AppError).friendly);
  } finally {
    initializing.value = false;
  }
});

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm('有未保存的修改，确定离开？', '提示', { type: 'warning' });
    return true;
  } catch {
    return false;
  }
});

async function submit(): Promise<void> {
  if (submitting.value) return; // 幂等：双击 / 回车连发只认一次
  const instance = formRef.value;
  if (!instance) return;
  const valid = await instance
    .validate()
    .then(() => true)
    .catch(() => false);
  if (!valid) {
    focusFirstError();
    return;
  }
  submitting.value = true;
  try {
    await save__PASCAL__({ id: isCreate.value ? '' : id.value, ...form });
    dirty.value = false;
    ElMessage.success('已保存');
    await router.replace('/__FEATURE__');
  } catch (error) {
    ElMessage.error((error as AppError).friendly);
  } finally {
    submitting.value = false;
  }
}

/** 报错在屏幕外 = 等于没报：长表单必须把首个错误滚到视口中间并聚焦 */
function focusFirstError(): void {
  const item = document.querySelector('.el-form-item.is-error');
  item?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  item?.querySelector<HTMLInputElement>('input')?.focus();
}

function back(): void {
  void router.push('/__FEATURE__');
}
</script>

<template>
  <PageContainer :title="isCreate ? '新建__TITLE__' : '__TITLE__详情'">
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="form" @submit.prevent="submit">
      <el-form-item label="编码" prop="code">
        <el-input v-model="form.code" placeholder="唯一编码" maxlength="32" />
      </el-form-item>
      <el-form-item label="名称" prop="name">
        <el-input v-model="form.name" placeholder="显示名称" maxlength="64" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="form.status" class="form__select">
          <el-option label="启用" value="enabled" />
          <el-option label="停用" value="disabled" />
        </el-select>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="4" maxlength="200" show-word-limit />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" native-type="submit" :loading="submitting">保存</el-button>
        <el-button @click="back">取消</el-button>
      </el-form-item>
    </el-form>
  </PageContainer>
</template>

<style scoped>
.form {
  max-width: var(--form-max-width);
}

.form__select {
  width: var(--control-width-select);
}
</style>
