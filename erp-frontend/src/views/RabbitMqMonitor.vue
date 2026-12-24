<template>
  <div class="rmq-page">
    <!-- Header -->
    <div class="rmq-header">
      <div class="rmq-title-group">
        <div class="rmq-title-icon">
          <el-icon :size="20"><Connection /></el-icon>
        </div>
        <div class="rmq-title-wrap">
          <h2 class="rmq-title">Hàng đợi RabbitMQ &amp; DLQ</h2>
          <p class="rmq-subtitle">
            Giám sát xử lý bất đồng bộ, giả lập Retry (10s × 3 lần) → Dead Letter Queue và Replay sự kiện.
          </p>
        </div>
      </div>
      <div class="rmq-actions">
        <el-popover placement="bottom-end" :width="250" trigger="click">
          <template #reference>
            <el-button :icon="Key" plain title="Xem tài khoản RabbitMQ UI">
              Tài khoản UI
            </el-button>
          </template>
          <div class="rmq-cred-popover">
            <div class="rmq-cred-title">Đăng nhập RabbitMQ UI</div>
            <div class="rmq-cred-row">
              <span class="rmq-cred-label">User:</span>
              <code class="rmq-cred-val">admin</code>
              <el-button size="small" text :icon="CopyDocument" @click="copyText('admin', 'Username')" />
            </div>
            <div class="rmq-cred-row">
              <span class="rmq-cred-label">Pass:</span>
              <code class="rmq-cred-val">admin123</code>
              <el-button size="small" text :icon="CopyDocument" @click="copyText('admin123', 'Mật khẩu')" />
            </div>
          </div>
        </el-popover>
        <el-button :icon="Monitor" plain @click="openRabbitUi">
          Mở RabbitMQ UI (15672)
        </el-button>
        <el-button type="primary" :icon="Refresh" :loading="loading" @click="fetchMessages">
          Làm mới
        </el-button>
      </div>
    </div>

    <!-- Sơ đồ luồng kiến trúc (Pipeline trực quan) -->
    <div class="rmq-pipeline">
      <div class="rmq-step">
        <span class="rmq-step-badge">1</span>
        <div>
          <div class="rmq-step-name">Producer</div>
          <div class="rmq-step-sub">Tạo đơn / Bắn thử</div>
        </div>
      </div>
      <el-icon class="rmq-arrow"><Right /></el-icon>
      <div class="rmq-step">
        <span class="rmq-step-badge">2</span>
        <div>
          <div class="rmq-step-name">Topic Exchange</div>
          <div class="rmq-step-sub">erp.order.exchange</div>
        </div>
      </div>
      <el-icon class="rmq-arrow"><Right /></el-icon>
      <div class="rmq-step">
        <span class="rmq-step-badge">3</span>
        <div>
          <div class="rmq-step-name">Main Queue</div>
          <div class="rmq-step-sub">Consumer @RabbitListener</div>
        </div>
      </div>
      <el-icon class="rmq-arrow"><Right /></el-icon>
      <div class="rmq-step rmq-step-warn">
        <span class="rmq-step-badge">4</span>
        <div>
          <div class="rmq-step-name">Retry Queue</div>
          <div class="rmq-step-sub">Chờ 10s × tối đa 3 lần</div>
        </div>
      </div>
      <el-icon class="rmq-arrow"><Right /></el-icon>
      <div class="rmq-step rmq-step-danger">
        <span class="rmq-step-badge">5</span>
        <div>
          <div class="rmq-step-name">DLQ &amp; DB</div>
          <div class="rmq-step-sub">Lưu lỗi &amp; Chờ Replay</div>
        </div>
      </div>
    </div>

    <!-- Thống kê nhanh -->
    <div class="rmq-stats-grid">
      <div class="rmq-stat-card">
        <div class="rmq-stat-icon is-slate">
          <el-icon :size="18"><List /></el-icon>
        </div>
        <div>
          <div class="rmq-stat-label">Tổng bản ghi DLQ</div>
          <div class="rmq-stat-value">{{ totalElements }}</div>
        </div>
      </div>
      <div class="rmq-stat-card">
        <div class="rmq-stat-icon is-amber">
          <el-icon :size="18"><Clock /></el-icon>
        </div>
        <div>
          <div class="rmq-stat-label">Đang chờ Replay (trang này)</div>
          <div class="rmq-stat-value">{{ pendingCount }}</div>
        </div>
      </div>
      <div class="rmq-stat-card">
        <div class="rmq-stat-icon is-green">
          <el-icon :size="18"><CircleCheck /></el-icon>
        </div>
        <div>
          <div class="rmq-stat-label">Đã Replay (trang này)</div>
          <div class="rmq-stat-value">{{ replayedCount }}</div>
        </div>
      </div>
    </div>

    <!-- Khối Thực hành / Test nhanh -->
    <div class="rmq-card rmq-test-box">
      <div class="rmq-test-head">
        <el-icon class="rmq-test-head-icon"><Promotion /></el-icon>
        <div>
          <div class="rmq-section-title">Thử nghiệm luồng Producer → Consumer</div>
          <div class="rmq-section-desc">
            Nhập mã đơn giả lập rồi chọn kịch bản. Nếu chọn giả lập lỗi, RabbitMQ sẽ tự thử lại 3 lần (30s) trước khi đẩy vào bảng DLQ.
          </div>
        </div>
      </div>

      <div class="rmq-test-controls">
        <el-input
          v-model="demoOrderCode"
          placeholder="Mã đơn demo (VD: ORD-DEMO-001)"
          class="rmq-order-input"
          :prefix-icon="Document"
          clearable
        />
        <el-button
          type="success"
          :icon="CircleCheck"
          plain
          :loading="publishing"
          @click="handleTestPublish(false)"
        >
          Bắn Event Thành công
        </el-button>
        <el-button
          type="danger"
          :icon="Warning"
          :loading="publishing"
          @click="handleTestPublish(true)"
        >
          Test Retry → DLQ (Giả lập lỗi)
        </el-button>
        <el-button
          type="warning"
          :icon="CopyDocument"
          plain
          :loading="publishing"
          @click="handleTestDuplicate"
        >
          Test Idempotency (Bắn trùng 2 lần)
        </el-button>
      </div>

      <div v-if="retryCountdown > 0" class="rmq-countdown-banner">
        <el-icon class="is-loading"><Loading /></el-icon>
        <span>
          Đang chờ RabbitMQ thử lại 3 lần (10s/lần)... Tự động làm mới bảng DLQ sau <strong>{{ retryCountdown }}s</strong>
        </span>
      </div>
    </div>

    <!-- Bộ lọc & Bảng DLQ / Idempotency -->
    <div class="rmq-card">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="Dead Letter Queue (DLQ)" name="dlq">
          <div class="rmq-toolbar">
            <div class="rmq-filters">
              <el-radio-group v-model="statusFilter" size="small" @change="handleFilterChange">
                <el-radio-button value="">Tất cả</el-radio-button>
                <el-radio-button value="PENDING_REPLAY">Chờ Replay</el-radio-button>
                <el-radio-button value="REPLAYED">Đã Replay</el-radio-button>
              </el-radio-group>
            </div>
            <div class="rmq-total-tag">
              Hiển thị <strong>{{ messages.length }}</strong> / <strong>{{ totalElements }}</strong> bản ghi
            </div>
          </div>

          <el-table
            :data="messages"
            v-loading="loading"
            stripe
            empty-text="Chưa có message lỗi nào trong DLQ — hệ thống đang chạy mượt!"
            style="width: 100%"
          >
            <el-table-column label="Mã đơn / Event" min-width="210">
              <template #default="{ row }">
                <div class="rmq-order-code">{{ extractOrderCode(row.payloadJson) }}</div>
                <div class="rmq-event-id" :title="row.eventId">{{ row.eventId }}</div>
              </template>
            </el-table-column>

            <el-table-column label="Lỗi gặp phải" min-width="220">
              <template #default="{ row }">
                <span class="rmq-error-text">{{ row.errorMessage || 'Không rõ lỗi' }}</span>
              </template>
            </el-table-column>

            <el-table-column label="Retry" width="90" align="center">
              <template #default="{ row }">
                <el-tag type="warning" effect="light" round>{{ row.retryCount }} lần</el-tag>
              </template>
            </el-table-column>

            <el-table-column label="Trạng thái" width="135" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status === 'REPLAYED' ? 'success' : 'danger'" effect="light">
                  {{ row.status === 'REPLAYED' ? 'Đã Replay' : 'Chờ Replay' }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column label="Thời gian" width="165">
              <template #default="{ row }">
                <div class="rmq-time">{{ formatDateTime(row.createdAt) }}</div>
                <div v-if="row.replayedAt" class="rmq-time-sub">
                  Replay: {{ formatDateTime(row.replayedAt) }}
                </div>
              </template>
            </el-table-column>

            <el-table-column label="Thao tác" width="190" align="right" fixed="right">
              <template #default="{ row }">
                <el-button size="small" :icon="View" text @click="openPayload(row)">
                  JSON
                </el-button>
                <el-button
                  size="small"
                  type="primary"
                  :icon="RefreshRight"
                  :disabled="row.status === 'REPLAYED'"
                  :loading="replayingId === row.id"
                  @click="handleReplay(row)"
                >
                  {{ row.status === 'REPLAYED' ? 'Đã xử lý' : 'Replay' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="rmq-pagination" v-if="totalElements > pageSize">
            <el-pagination
              background
              layout="prev, pager, next"
              :current-page="currentPage + 1"
              :page-size="pageSize"
              :total="totalElements"
              @current-change="handlePageChange"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="Đã xử lý (Idempotency)" name="processed">
          <div class="rmq-toolbar">
            <div class="rmq-section-desc" style="margin-top: 0;">
              Mỗi <code>eventId</code> chỉ được ghi nhận và xử lý <strong>đúng 1 lần duy nhất</strong> (chống gửi trùng khi RabbitMQ retry hoặc duplicate).
            </div>
            <div class="rmq-total-tag">
              Tổng: <strong>{{ processedTotal }}</strong> event đã ghi nhận
            </div>
          </div>

          <el-table
            :data="processedEvents"
            v-loading="loading"
            stripe
            empty-text="Chưa có event nào được ghi nhận"
            style="width: 100%"
          >
            <el-table-column label="Event ID (Unique Key)" min-width="260">
              <template #default="{ row }">
                <span class="rmq-order-code">{{ row.eventId }}</span>
              </template>
            </el-table-column>
            <el-table-column label="Loại sự kiện" width="170">
              <template #default="{ row }">
                <el-tag effect="plain">{{ row.eventType || 'N/A' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Mã đơn hàng" width="180">
              <template #default="{ row }">
                <strong>{{ row.orderCode || '—' }}</strong>
              </template>
            </el-table-column>
            <el-table-column label="Thời gian xử lý" width="180">
              <template #default="{ row }">
                <span class="rmq-time">{{ formatDateTime(row.processedAt) }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="Outbox Pattern (Zero Lost Events)" name="outbox">
          <div class="rmq-toolbar">
            <div class="rmq-section-desc" style="margin-top: 0;">
              Sự kiện được lưu cùng DB Transaction với đơn hàng. Nếu RabbitMQ tạm tắt, Worker tự đẩy bù mỗi 5 giây khi RabbitMQ bật lại.
            </div>
            <div class="rmq-actions">
              <el-button size="small" type="primary" plain :icon="RefreshRight" :loading="relaying" @click="handleTriggerRelay">
                Chạy Outbox Relay ngay
              </el-button>
            </div>
          </div>

          <el-table
            :data="outboxEvents"
            v-loading="loading"
            stripe
            empty-text="Chưa có bản ghi Outbox nào (hãy thử tạo đơn hàng trên ERP)"
            style="width: 100%"
          >
            <el-table-column label="Đơn hàng / Event" min-width="210">
              <template #default="{ row }">
                <div class="rmq-order-code">{{ row.aggregateId || 'N/A' }}</div>
                <div class="rmq-event-id" :title="row.eventId">{{ row.eventId }}</div>
              </template>
            </el-table-column>
            <el-table-column label="Routing Key" min-width="190">
              <template #default="{ row }">
                <code>{{ row.routingKey }}</code>
              </template>
            </el-table-column>
            <el-table-column label="Trạng thái" width="120" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status === 'SENT' ? 'success' : (row.status === 'PENDING' ? 'warning' : 'danger')" effect="light">
                  {{ row.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Thử lại" width="85" align="center">
              <template #default="{ row }">
                <span>{{ row.retryCount }}</span>
              </template>
            </el-table-column>
            <el-table-column label="Thời gian" width="165">
              <template #default="{ row }">
                <div class="rmq-time">{{ formatDateTime(row.createdAt) }}</div>
                <div v-if="row.sentAt" class="rmq-time-sub">
                  Sent: {{ formatDateTime(row.sentAt) }}
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- Modal xem Payload JSON -->
    <el-dialog v-model="payloadModalVisible" title="Chi tiết Payload Event" width="560px">
      <pre class="rmq-json-pre">{{ selectedPayloadPretty }}</pre>
      <template #footer>
        <el-button @click="payloadModalVisible = false">Đóng</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Connection,
  Monitor,
  Refresh,
  Right,
  List,
  Clock,
  CircleCheck,
  Promotion,
  Document,
  Warning,
  Loading,
  View,
  RefreshRight,
  CopyDocument,
  Key
} from '@element-plus/icons-vue'
import api from '../api'

// Helpers đặt lên đầu tránh lỗi Temporal Dead Zone
const formatDateTime = (val) => {
  if (!val) return '—'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const extractOrderCode = (jsonStr) => {
  if (!jsonStr) return 'N/A'
  try {
    const obj = JSON.parse(jsonStr)
    return obj.orderCode || 'N/A'
  } catch {
    return 'N/A'
  }
}

const activeTab = ref('dlq')
const messages = ref([])
const processedEvents = ref([])
const processedTotal = ref(0)
const outboxEvents = ref([])
const relaying = ref(false)
const loading = ref(false)
const publishing = ref(false)
const replayingId = ref(null)
const statusFilter = ref('')
const currentPage = ref(0)
const pageSize = 20
const totalElements = ref(0)
const demoOrderCode = ref('ORD-DEMO-001')

const payloadModalVisible = ref(false)
const selectedPayloadPretty = ref('')

const retryCountdown = ref(0)
let countdownTimer = null

const pendingCount = computed(() => messages.value.filter((m) => m.status !== 'REPLAYED').length)
const replayedCount = computed(() => messages.value.filter((m) => m.status === 'REPLAYED').length)

const stopCountdown = () => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  retryCountdown.value = 0
}

const startRetryCountdown = () => {
  stopCountdown()
  retryCountdown.value = 32
  countdownTimer = setInterval(() => {
    retryCountdown.value -= 1
    if (retryCountdown.value <= 0) {
      stopCountdown()
      fetchMessages()
    }
  }, 1000)
}

const fetchMessages = async () => {
  loading.value = true
  try {
    if (activeTab.value === 'processed') {
      const res = await api.get('/admin/rabbitmq/processed-events', { params: { page: 0, size: 20 } })
      processedEvents.value = res.data?.content ?? []
      processedTotal.value = res.data?.totalElements ?? 0
    } else if (activeTab.value === 'outbox') {
      const res = await api.get('/admin/rabbitmq/outbox-events', { params: { page: 0, size: 20 } })
      outboxEvents.value = res.data?.content ?? []
    } else {
      const params = { page: currentPage.value, size: pageSize }
      if (statusFilter.value) params.status = statusFilter.value
      const res = await api.get('/admin/rabbitmq/dlq-messages', { params })
      messages.value = res.data?.content ?? []
      totalElements.value = res.data?.totalElements ?? 0
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || 'Không tải được dữ liệu RabbitMQ')
  } finally {
    loading.value = false
  }
}

const handleTriggerRelay = async () => {
  relaying.value = true
  try {
    const res = await api.post('/admin/rabbitmq/outbox-relay')
    ElMessage.success(res.data?.message || 'Đã chạy Outbox Relay!')
    await fetchMessages()
  } catch (err) {
    ElMessage.error(err.response?.data?.message || 'Chạy Outbox Relay thất bại')
  } finally {
    relaying.value = false
  }
}

const handleTabChange = () => {
  fetchMessages()
}

const handleTestDuplicate = async () => {
  publishing.value = true
  try {
    const code = (demoOrderCode.value || '').trim() || 'ORD-DUP-001'
    const res = await api.post('/admin/rabbitmq/test-duplicate', null, {
      params: { orderCode: code }
    })
    ElMessage.success(res.data?.message || 'Đã bắn 2 event trùng lặp!')
    activeTab.value = 'processed'
    setTimeout(fetchMessages, 800)
  } catch (err) {
    ElMessage.error(err.response?.data?.message || 'Test Idempotency thất bại')
  } finally {
    publishing.value = false
  }
}

const handleTestPublish = async (simulateFailure) => {
  publishing.value = true
  try {
    const code = (demoOrderCode.value || '').trim() || 'ORD-DEMO-001'
    const res = await api.post('/admin/rabbitmq/test-publish', null, {
      params: { orderCode: code, simulateFailure }
    })
    ElMessage.success(res.data?.message || 'Đã bắn event!')
    if (simulateFailure) {
      startRetryCountdown()
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || 'Bắn event thất bại')
  } finally {
    publishing.value = false
  }
}

const handleReplay = async (row) => {
  replayingId.value = row.id
  try {
    const res = await api.post(`/admin/rabbitmq/dlq-messages/${row.id}/replay`)
    ElMessage.success(res.data?.message || 'Replay thành công!')
    await fetchMessages()
  } catch (err) {
    ElMessage.error(err.response?.data?.message || 'Replay thất bại')
  } finally {
    replayingId.value = null
  }
}

const handleFilterChange = () => {
  currentPage.value = 0
  fetchMessages()
}

const handlePageChange = (page1Based) => {
  currentPage.value = page1Based - 1
  fetchMessages()
}

const openPayload = (row) => {
  try {
    selectedPayloadPretty.value = JSON.stringify(JSON.parse(row.payloadJson || '{}'), null, 2)
  } catch {
    selectedPayloadPretty.value = row.payloadJson || ''
  }
  payloadModalVisible.value = true
}

const openRabbitUi = () => {
  window.open('http://localhost:15672', '_blank', 'noopener,noreferrer')
}

const copyText = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success(`Đã copy ${label}: ${text}`)
  } catch {
    ElMessage.info(`${label}: ${text}`)
  }
}

onMounted(fetchMessages)
onUnmounted(stopCountdown)
</script>

<style scoped>
.rmq-page {
  padding: 20px 24px 64px;
  max-width: 1280px;
  margin: 0 auto;
  min-width: 0;
}

.rmq-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.rmq-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 320px;
  min-width: 0;
}

.rmq-title-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
  color: #ea580c;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid #fed7aa;
}

.rmq-title-wrap {
  min-width: 0;
}

.rmq-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.rmq-subtitle {
  margin: 3px 0 0;
  font-size: 13px;
  color: #64748b;
}

.rmq-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rmq-actions .el-button {
  white-space: nowrap;
  height: 34px;
}

.rmq-cred-popover {
  color: #0f172a;
}

.rmq-cred-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 8px;
}

.rmq-cred-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 0;
}

.rmq-cred-label {
  font-size: 12.5px;
  color: #64748b;
  width: 38px;
}

.rmq-cred-val {
  flex: 1;
  background: #f1f5f9;
  color: #0f172a;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
}

/* Sơ đồ luồng trực quan */
.rmq-pipeline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
}

.rmq-step {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 7px 11px;
}

.rmq-step-badge {
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rmq-step-warn .rmq-step-badge {
  background: #fffbeb;
  color: #d97706;
}

.rmq-step-danger .rmq-step-badge {
  background: #fef2f2;
  color: #dc2626;
}

.rmq-step-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.2;
}

.rmq-step-sub {
  font-size: 11px;
  color: #64748b;
}

.rmq-arrow {
  color: #94a3b8;
  font-size: 14px;
}

/* Stat cards */
.rmq-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.rmq-stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 16px;
}

.rmq-stat-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.rmq-stat-icon.is-slate {
  background: #f1f5f9;
  color: #334155;
}

.rmq-stat-icon.is-amber {
  background: #fffbeb;
  color: #d97706;
}

.rmq-stat-icon.is-green {
  background: #f0fdf4;
  color: #16a34a;
}

.rmq-stat-label {
  font-size: 12px;
  color: #64748b;
}

.rmq-stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
}

.rmq-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px 20px;
  margin-bottom: 16px;
  min-width: 0;
}

.rmq-test-box {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rmq-test-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.rmq-test-head-icon {
  color: #2563eb;
  font-size: 18px;
  margin-top: 2px;
}

.rmq-section-title {
  font-size: 15px;
  font-weight: 600;
  color: #0f172a;
}

.rmq-section-desc {
  margin-top: 3px;
  font-size: 13px;
  color: #64748b;
}

.rmq-test-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.rmq-order-input {
  width: 240px;
}

.rmq-test-controls .el-button {
  white-space: nowrap;
}

.rmq-countdown-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 13px;
}

.rmq-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.rmq-total-tag {
  font-size: 13px;
  color: #475569;
}

.rmq-order-code {
  font-weight: 600;
  color: #0f172a;
  white-space: nowrap;
}

.rmq-event-id {
  font-size: 11px;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 210px;
}

.rmq-error-text {
  font-size: 13px;
  color: #b91c1c;
}

.rmq-time {
  font-size: 12.5px;
  color: #334155;
  white-space: nowrap;
}

.rmq-time-sub {
  font-size: 11px;
  color: #16a34a;
  white-space: nowrap;
}

.rmq-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.rmq-json-pre {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 14px;
  font-size: 12.5px;
  color: #0f172a;
  overflow-x: auto;
  max-height: 360px;
  margin: 0;
}
</style>
