<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import { PERMS } from '@/api/permissions';
import EmptyState from '@/shared/components/EmptyState.vue';
import PageContainer from '@/shared/components/PageContainer.vue';
import { usePermission } from '@/shared/composables/usePermission';
import { useQuerySync } from '@/shared/composables/useQuerySync';
import { useTable } from '@/shared/composables/useTable';
import { formatDateTime } from '@/shared/utils/datetime';
import { fenToYuan } from '@/shared/utils/money';

import { fetchOrders } from '../api';
import type { OrderRow } from '../types';

defineOptions({ name: 'Workbench' });

const router = useRouter();
const { can } = usePermission();

/* 筛选条件全部落 URL：刷新不丢、链接可分享、后退能回到原位 */
const { state: query, commit } = useQuerySync({ keyword: '', status: '', page: 1, pageSize: 20 });

const { state, load, goPage, changePageSize } = useTable<OrderRow>({
  pageSize: Number(query.pageSize) || 20,
  fetcher: (page, pageSize) =>
    fetchOrders({
      keyword: String(query.keyword || ''),
      status: String(query.status || ''),
      page,
      pageSize,
    }),
});

const keywordModel = computed({
  get: () => String(query.keyword || ''),
  set: (value: string) => {
    query.keyword = value;
  },
});

const statusModel = computed({
  get: () => String(query.status || ''),
  set: (value: string) => {
    query.status = value;
  },
});

onMounted(() => {
  void load(true);
});

function search(): void {
  query.page = 1;
  commit();
  void load(true);
}

function reset(): void {
  query.keyword = '';
  query.status = '';
  query.page = 1;
  query.pageSize = 20;
  commit();
  void load(true);
}

function onPageChange(page: number): void {
  query.page = page;
  commit();
  void goPage(page);
}

function onSizeChange(size: number): void {
  query.pageSize = size;
  query.page = 1;
  commit();
  void changePageSize(size);
}

function openDetail(row: OrderRow): void {
  void router.push(`/workbench/${row.id}`);
}

function createNew(): void {
  void router.push('/workbench/new');
}

function exportCsv(): void {
  // 导出是长任务：真实实现应由后端生成文件 + 前端轮询进度，不要在前端拼 CSV 拉全量
  ElMessage.info('导出任务已提交，完成后可在下载中心查看');
}

function statusText(status: OrderRow['status']): string {
  if (status === 'paid') return '已支付';
  if (status === 'closed') return '已关闭';
  return '草稿';
}
</script>

<template>
  <PageContainer title="工作台" desc="列表页模板：筛选进 URL、空/载/错/无更多四态、分页有界。">
    <template #extra>
      <el-button v-permission="PERMS.exampleWrite" type="primary" @click="createNew">新建工单</el-button>
    </template>

    <el-form inline class="filter" @submit.prevent>
      <el-form-item label="关键字">
        <el-input v-model="keywordModel" placeholder="单号 / 客户" clearable @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="statusModel" placeholder="全部" clearable class="filter__select">
          <el-option label="草稿" value="draft" />
          <el-option label="已支付" value="paid" />
          <el-option label="已关闭" value="closed" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
        <el-button v-if="can(PERMS.exampleExport)" @click="exportCsv">导出</el-button>
      </el-form-item>
    </el-form>

    <EmptyState
      v-if="state.error"
      title="加载失败"
      :desc="state.error.friendly"
      retry-text="重试"
      @retry="load(true)"
    />

    <template v-else>
      <el-table v-loading="state.loading" :data="state.list" row-key="id" border stripe>
        <el-table-column prop="orderNo" label="单号" min-width="160" />
        <el-table-column prop="customer" label="客户" min-width="160" />
        <el-table-column label="金额（元）" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.amountFen) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag
              :type="row.status === 'paid' ? 'success' : row.status === 'closed' ? 'info' : 'warning'"
              size="small"
            >
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="180">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState v-if="state.loaded" title="暂无数据" desc="调整筛选条件后再试" />
          <span v-else class="filter__loading">加载中…</span>
        </template>
      </el-table>

      <div class="pager">
        <el-pagination
          :current-page="state.page"
          :page-size="state.pageSize"
          :total="state.total"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="onPageChange"
          @size-change="onSizeChange"
        />
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.filter {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
  padding-bottom: var(--space-2);
  border-bottom: var(--border-width) solid var(--color-divider);
}

.filter__select {
  width: var(--control-width-select);
}

.filter__loading {
  color: var(--color-text-secondary);
}

.pager {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--space-3);
}
</style>
