<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';

import type { AppError } from '@/api/errors';
import PageContainer from '@/shared/components/PageContainer.vue';
import { fenToYuan, yuanToFen } from '@/shared/utils/money';

import { fetchOrder, saveOrder } from '../api';
import type { OrderForm } from '../types';

defineOptions({ name: 'WorkbenchDetail' });

const route = useRoute();
const router = useRouter();
const id = computed(() => String(route.params.id ?? ''));
const isCreate = computed(() => id.value === 'new');

const formRef = ref<FormInstance>();
const submitting = ref(false);
const initializing = ref(true);
const dirty = ref(false);

const form = reactive<OrderForm>({ customer: '', amountYuan: '', status: 'draft', remark: '' });

const rules: FormRules<OrderForm> = {
  customer: [{ required: true, message: '请填写客户名称', trigger: 'blur' }],
  amountYuan: [
    { required: true, message: '请填写金额', trigger: 'blur' },
    { pattern: /^\d+(\.\d{1,2})?$/, message: '金额格式应为 0.00', trigger: 'blur' },
  ],
};

/* 脏检查：离开前必须确认，否则用户一次误点就丢掉一整张表单 */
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
      const detail = await fetchOrder(id.value);
      form.customer = detail.customer;
      form.amountYuan = fenToYuan(detail.amountFen);
      form.status = detail.status;
      form.remark = detail.remark;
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
  const fen = yuanToFen(form.amountYuan);
  if (fen === null || fen <= 0) {
    ElMessage.error('金额必须大于 0');
    return;
  }
  submitting.value = true;
  try {
    await saveOrder({
      id: isCreate.value ? '' : id.value,
      customer: form.customer,
      amountFen: fen,
      status: form.status,
      remark: form.remark,
    });
    dirty.value = false;
    ElMessage.success('已保存');
    await router.replace('/workbench');
  } catch (error) {
    ElMessage.error((error as AppError).friendly);
  } finally {
    submitting.value = false;
  }
}

/** 报错在屏幕外 = 等于没报：PC 长表单必须把首个错误滚到视口中间并聚焦 */
function focusFirstError(): void {
  const item = document.querySelector('.el-form-item.is-error');
  item?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const input = item?.querySelector<HTMLInputElement>('input');
  input?.focus();
}

function back(): void {
  void router.push('/workbench');
}
</script>

<template>
  <PageContainer
    :title="isCreate ? '新建工单' : '工单详情'"
    desc="表单页模板：失焦校验 + 提交聚焦首个错误 + 离开确认 + 幂等提交。"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="form"
      @submit.prevent="submit"
    >
      <el-form-item label="客户名称" prop="customer">
        <el-input v-model="form.customer" placeholder="请输入客户名称" maxlength="64" />
      </el-form-item>
      <el-form-item label="金额（元）" prop="amountYuan">
        <el-input v-model="form.amountYuan" placeholder="0.00" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="form.status" class="form__select">
          <el-option label="草稿" value="draft" />
          <el-option label="已支付" value="paid" />
          <el-option label="已关闭" value="closed" />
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
