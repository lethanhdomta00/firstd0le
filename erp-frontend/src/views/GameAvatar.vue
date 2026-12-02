<template>
  <div class="game-avatar-page">
    <!-- Header -->
    <div class="page-header-bar">
      <div class="header-title-block">
        <span class="title-icon-badge">🌱</span>
        <div class="title-texts">
          <div class="title-line">
            <h1 class="page-title">Trung tâm Giải trí &amp; Quản trị Game Avatar 2D</h1>
            <el-tag :type="overview.serverOnline ? 'success' : 'danger'" size="small" effect="dark">
              {{ overview.serverOnline ? `SERVER ONLINE (${overview.serverPort ?? 19128})` : 'SERVER OFFLINE' }}
            </el-tag>
          </div>
          <span class="page-subtitle">Quản lý máy chủ Avatar Thành Phố Diệu Kỳ, tài khoản, nhân vật, Xu/Lượng/Xèng, bang hội &amp; Giftcode.</span>
        </div>
      </div>

      <div class="header-actions">
        <el-button size="small" plain @click="$router.push('/games')">
          <span>← Sảnh Game</span>
        </el-button>
        <el-button size="small" :loading="statusLoading" @click="fetchOverview">
          <el-icon><Refresh /></el-icon>
          <span>Làm mới</span>
        </el-button>
        <el-button
          v-if="!overview.serverOnline && canManage"
          size="small"
          type="warning"
          :loading="startingServer"
          @click="handleStartServer"
        >
          <span>⚡ Bật Server Avatar</span>
        </el-button>
        <el-button
          size="small"
          type="primary"
          :loading="launchingClient"
          @click="handleLaunchClient"
        >
          <span>🚀 Mở Game Avatar</span>
        </el-button>
      </div>
    </div>

    <!-- Main Tabs -->
    <div class="tabs-panel">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <!-- TAB 1: TỔNG QUAN -->
        <el-tab-pane label="🎮 Trạng thái & Kết nối" name="overview">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Trạng thái Máy chủ</div>
              <div class="kpi-value" :class="overview.serverOnline ? 'text-emerald' : 'text-red'">
                {{ overview.serverOnline ? 'Đang chạy' : 'Đang tắt' }}
              </div>
              <div class="kpi-sub">{{ overview.serverHost }}:{{ overview.serverPort }}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Tài khoản Game</div>
              <div class="kpi-value text-teal">{{ formatNumber(overview.totalUsers) }}</div>
              <div class="kpi-sub">Database: avatar_2x</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Nhân vật đã tạo</div>
              <div class="kpi-value text-blue">{{ formatNumber(overview.totalPlayers) }}</div>
              <div class="kpi-sub">Đang Online: {{ overview.onlinePlayers ?? 0 }}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Vật phẩm &amp; Bang hội</div>
              <div class="kpi-value text-slate">{{ formatNumber(overview.totalItems) }}</div>
              <div class="kpi-sub">Bang hội: {{ overview.totalClans ?? 0 }} • Giftcode: {{ overview.totalGiftcodes ?? 0 }}</div>
            </div>
          </div>

          <div class="launch-guide-box">
            <div class="guide-left">
              <h3>Hướng dẫn kết nối Client Avatar 2D</h3>
              <ul>
                <li><strong>Bước 1:</strong> Đảm bảo trạng thái Server phía trên hiển thị <code>SERVER ONLINE (19128)</code>. Nếu đang tắt, bấm <strong>⚡ Bật Server Avatar</strong>.</li>
                <li><strong>Bước 2:</strong> Chép file client <code>Avatar258.jar</code> (hoặc <code>Avatar_Local.jar</code>) đã trỏ IP <code>127.0.0.1:19128</code> vào thư mục server Avatar, rồi bấm <strong>🚀 Mở Game Avatar</strong>.</li>
                <li><strong>Bước 3:</strong> Tạo tài khoản mới tại tab <strong>👤 Tài khoản Game</strong> (tự động mã hóa mật khẩu MD5) rồi vào thành phố trải nghiệm!</li>
              </ul>
            </div>
            <div class="guide-right">
              <el-button type="primary" size="large" :loading="launchingClient" @click="handleLaunchClient">
                🎮 VÀO CHƠI NGAY (MỞ CLIENT)
              </el-button>
            </div>
          </div>
        </el-tab-pane>

        <!-- TAB 2: TÀI KHOẢN -->
        <el-tab-pane v-if="canManage" label="👤 Tài khoản Game" name="users">
          <div class="toolbar-row">
            <el-input
              v-model="userKeyword"
              size="small"
              placeholder="Tìm tên tài khoản..."
              clearable
              style="width: 240px"
              @keyup.enter="fetchUsers(0)"
              @clear="fetchUsers(0)"
            />
            <el-button size="small" type="primary" plain @click="fetchUsers(0)">Tìm kiếm</el-button>
            <el-button size="small" type="success" @click="createUserVisible = true">+ Tạo Tài khoản</el-button>
          </div>

          <el-table v-loading="usersLoading" :data="usersList" size="small" stripe style="width: 100%">
            <el-table-column prop="id" label="ID" width="75" />
            <el-table-column prop="username" label="Tên tài khoản" min-width="150">
              <template #default="{ row }">
                <span class="font-semibold">{{ row.username }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="vnd" label="VNĐ" width="120" align="right">
              <template #default="{ row }">{{ formatNumber(row.vnd) }}</template>
            </el-table-column>
            <el-table-column prop="tongnap" label="Tổng nạp" width="120" align="right">
              <template #default="{ row }">{{ formatNumber(row.tongnap) }}</template>
            </el-table-column>
            <el-table-column label="Kích hoạt" width="110" align="center">
              <template #default="{ row }">
                <el-tag :type="row.active === 1 ? 'success' : 'info'" size="small">
                  {{ row.active === 1 ? 'Đã KH' : 'Chưa KH' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Khóa" width="110" align="center">
              <template #default="{ row }">
                <el-tag :type="row.login_lock === 1 ? 'danger' : 'success'" size="small">
                  {{ row.login_lock === 1 ? 'Đang khóa' : 'Bình thường' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Thao tác" width="260" align="right">
              <template #default="{ row }">
                <el-button size="small" type="primary" link @click="openTopupModal(row)">💰 Nạp VNĐ</el-button>
                <el-button size="small" type="success" link @click="handleToggleActive(row)">
                  {{ row.active === 1 ? 'Tắt KH' : 'Kích hoạt' }}
                </el-button>
                <el-button
                  size="small"
                  :type="row.login_lock === 1 ? 'success' : 'danger'"
                  link
                  @click="handleToggleLock(row)"
                >
                  {{ row.login_lock === 1 ? '🔓 Mở khóa' : '🔒 Khóa' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination-row">
            <span class="total-text">Tổng: {{ usersTotal }} tài khoản</span>
            <el-pagination
              background
              layout="prev, pager, next"
              :total="usersTotal"
              :page-size="15"
              :current-page="usersPage + 1"
              @current-change="p => fetchUsers(p - 1)"
            />
          </div>
        </el-tab-pane>

        <!-- TAB 3: NHÂN VẬT & BUFF -->
        <el-tab-pane v-if="canManage" label="🌾 Nhân vật & Buff" name="players">
          <div class="toolbar-row">
            <el-input
              v-model="playerKeyword"
              size="small"
              placeholder="Tìm theo username hoặc user_id..."
              clearable
              style="width: 260px"
              @keyup.enter="fetchPlayers(0)"
              @clear="fetchPlayers(0)"
            />
            <el-button size="small" type="primary" plain @click="fetchPlayers(0)">Tìm kiếm</el-button>
          </div>

          <el-table v-loading="playersLoading" :data="playersList" size="small" stripe style="width: 100%">
            <el-table-column prop="id" label="ID" width="70" />
            <el-table-column prop="username" label="Tài khoản" min-width="140">
              <template #default="{ row }">
                <span class="font-semibold">{{ row.username || `User #${row.user_id}` }}</span>
              </template>
            </el-table-column>
            <el-table-column label="Online" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="row.is_online === 1 ? 'success' : 'info'" size="small">
                  {{ row.is_online === 1 ? 'Online' : 'Offline' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="level_main" label="Level" width="80" align="center">
              <template #default="{ row }">{{ row.level_main ?? 1 }}</template>
            </el-table-column>
            <el-table-column prop="xu" label="Xu" width="140" align="right">
              <template #default="{ row }">{{ formatNumber(row.xu) }}</template>
            </el-table-column>
            <el-table-column prop="luong" label="Lượng" width="110" align="right">
              <template #default="{ row }">{{ formatNumber(row.luong) }}</template>
            </el-table-column>
            <el-table-column prop="xeng" label="Xèng" width="110" align="right">
              <template #default="{ row }">{{ formatNumber(row.xeng) }}</template>
            </el-table-column>
            <el-table-column label="Thao tác" width="140" align="right">
              <template #default="{ row }">
                <el-button size="small" type="warning" link @click="openBuffModal(row)">⚡ Buff Tài sản</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination-row">
            <span class="total-text">Tổng: {{ playersTotal }} nhân vật</span>
            <el-pagination
              background
              layout="prev, pager, next"
              :total="playersTotal"
              :page-size="15"
              :current-page="playersPage + 1"
              @current-change="p => fetchPlayers(p - 1)"
            />
          </div>
        </el-tab-pane>

        <!-- TAB 4: BANG HỘI & GIFTCODE -->
        <el-tab-pane v-if="canManage" label="🏰 Bang hội & Giftcode" name="clans">
          <div class="split-sections">
            <div>
              <div class="section-header">
                <h3>🎁 Danh sách Giftcode</h3>
                <el-button size="small" type="success" @click="createGiftVisible = true">+ Tạo Giftcode</el-button>
              </div>
              <el-table v-loading="giftLoading" :data="giftcodesList" size="small" stripe>
                <el-table-column prop="code" label="Mã Code" min-width="130">
                  <template #default="{ row }">
                    <el-tag type="warning" size="small" effect="plain">{{ row.code }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="num" label="Lượt" width="75" align="center" />
                <el-table-column prop="message" label="Lời nhắn" min-width="180" show-overflow-tooltip />
              </el-table>
            </div>

            <div>
              <div class="section-header">
                <h3>🏰 Bang hội (Clans)</h3>
                <el-button size="small" plain @click="fetchClans(0)">Làm mới</el-button>
              </div>
              <el-table v-loading="clansLoading" :data="clansList" size="small" stripe>
                <el-table-column prop="id" label="ID" width="60" />
                <el-table-column prop="name" label="Tên Bang" min-width="140" />
                <el-table-column prop="xu" label="Quỹ Xu" width="110" align="right">
                  <template #default="{ row }">{{ formatNumber(row.xu) }}</template>
                </el-table-column>
                <el-table-column prop="luong" label="Quỹ Lượng" width="100" align="right">
                  <template #default="{ row }">{{ formatNumber(row.luong) }}</template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </el-tab-pane>

        <!-- TAB 5: KHO VẬT PHẨM -->
        <el-tab-pane v-if="canManage" label="🎒 Kho Vật phẩm" name="items">
          <div class="toolbar-row">
            <el-input
              v-model="itemKeyword"
              size="small"
              placeholder="Tìm tên hoặc ID vật phẩm..."
              clearable
              style="width: 260px"
              @keyup.enter="fetchItems(0)"
              @clear="fetchItems(0)"
            />
            <el-button size="small" type="primary" plain @click="fetchItems(0)">Tìm kiếm</el-button>
          </div>

          <el-table v-loading="itemsLoading" :data="itemsList" size="small" stripe style="width: 100%">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column label="Ảnh" width="70" align="center">
              <template #default="{ row }">
                <img
                  v-if="row.icon !== null && row.icon !== undefined && row.icon >= 0"
                  :src="`/api/game-avatar/icons/${row.icon}`"
                  :alt="row.name"
                  class="avatar-item-icon"
                  @error="e => { e.target.style.display = 'none' }"
                />
              </template>
            </el-table-column>
            <el-table-column prop="name" label="Tên vật phẩm" min-width="200">
              <template #default="{ row }">
                <span class="font-semibold">{{ row.name }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="icon" label="Icon" width="85" align="center" />
            <el-table-column prop="coin" label="Giá Xu" width="120" align="right">
              <template #default="{ row }">{{ formatNumber(row.coin) }}</template>
            </el-table-column>
            <el-table-column prop="gold" label="Giá Lượng" width="110" align="right">
              <template #default="{ row }">{{ formatNumber(row.gold) }}</template>
            </el-table-column>
            <el-table-column prop="level" label="Level" width="80" align="center" />
          </el-table>

          <div class="pagination-row">
            <span class="total-text">Tổng: {{ itemsTotal }} vật phẩm</span>
            <el-pagination
              background
              layout="prev, pager, next"
              :total="itemsTotal"
              :page-size="20"
              :current-page="itemsPage + 1"
              @current-change="p => fetchItems(p - 1)"
            />
          </div>
        </el-tab-pane>

        <!-- TAB 6: NHẬT KÝ SERVER -->
        <el-tab-pane v-if="canManage" label="📜 Nhật ký Server" name="logs">
          <div class="toolbar-row" style="justify-content: space-between; align-items: center;">
            <span class="total-text">File log: <strong>{{ logFileName || 'Chưa có' }}</strong></span>
            <el-button size="small" :loading="logsLoading" @click="fetchLogs">🔄 Tải lại Log</el-button>
          </div>
          <pre class="log-console">{{ logLines.length ? logLines.join('\n') : 'Không có dữ liệu log.' }}</pre>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- Modal Tạo Tài khoản -->
    <el-dialog v-model="createUserVisible" title="Tạo Tài khoản Avatar Mới" width="420px">
      <el-form label-position="top" size="small">
        <el-form-item label="Tên đăng nhập (3-20 ký tự)">
          <el-input v-model="newUserForm.username" placeholder="vd: nongdan01" />
        </el-form-item>
        <el-form-item label="Mật khẩu (tự mã hóa MD5)">
          <el-input v-model="newUserForm.password" type="password" show-password placeholder="Nhập mật khẩu" />
        </el-form-item>
        <el-form-item label="VNĐ khởi tạo">
          <el-input-number v-model="newUserForm.vnd" :min="0" :step="50000" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="createUserVisible = false">Hủy</el-button>
        <el-button size="small" type="primary" :loading="submitting" @click="handleCreateUser">Tạo ngay</el-button>
      </template>
    </el-dialog>

    <!-- Modal Nạp VNĐ -->
    <el-dialog v-model="topupVisible" :title="`Nạp VNĐ: ${selectedUser?.username ?? ''}`" width="380px">
      <el-form label-position="top" size="small">
        <el-form-item label="Số VNĐ cộng thêm (nhập số âm để trừ)">
          <el-input-number v-model="topupVndDelta" :step="50000" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="topupVisible = false">Hủy</el-button>
        <el-button size="small" type="primary" :loading="submitting" @click="handleTopup">Xác nhận</el-button>
      </template>
    </el-dialog>

    <!-- Modal Buff Nhân vật -->
    <el-dialog v-model="buffVisible" :title="`Buff Nhân vật: ${selectedPlayer?.username ?? '#' + (selectedPlayer?.id ?? '')}`" width="440px">
      <el-form label-position="top" size="small">
        <el-form-item label="Cộng Xu">
          <el-input-number v-model="buffForm.xuDelta" :step="1000000" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Cộng Lượng">
          <el-input-number v-model="buffForm.luongDelta" :step="1000" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Cộng Xèng">
          <el-input-number v-model="buffForm.xengDelta" :step="500" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Set Level mới (để trống nếu giữ nguyên)">
          <el-input-number v-model="buffForm.levelSet" :min="1" :max="999" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="buffVisible = false">Hủy</el-button>
        <el-button size="small" type="warning" :loading="submitting" @click="handleBuffPlayer">⚡ Buff ngay</el-button>
      </template>
    </el-dialog>

    <!-- Modal Tạo Giftcode -->
    <el-dialog v-model="createGiftVisible" title="Phát hành Giftcode Avatar Mới" width="420px">
      <el-form label-position="top" size="small">
        <el-form-item label="Mã Giftcode">
          <el-input v-model="newGiftForm.code" placeholder="vd: AVATAR2026" />
        </el-form-item>
        <el-form-item label="Giới hạn lượt dùng">
          <el-input-number v-model="newGiftForm.num" :min="1" :step="10" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Lời nhắn">
          <el-input v-model="newGiftForm.message" placeholder="Quà tặng nội bộ ERP Cloud" />
        </el-form-item>
        <el-form-item label="Dữ liệu thưởng (JSON)">
          <el-input v-model="newGiftForm.data" placeholder='[{"id":0,"quantity":1}] hoặc []' />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="createGiftVisible = false">Hủy</el-button>
        <el-button size="small" type="success" :loading="submitting" @click="handleCreateGiftcode">Phát hành</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { useAuthStore } from '../store/auth'
import api from '../api'

function formatNumber(val) {
  return Number(val ?? 0).toLocaleString('vi-VN')
}

const route = useRoute()
const authStore = useAuthStore()
const canManage = computed(() => authStore.isAdmin || authStore.user?.role === 'MANAGER')

const activeTab = ref('overview')
const statusLoading = ref(false)
const startingServer = ref(false)
const launchingClient = ref(false)
const submitting = ref(false)

const overview = reactive({
  serverOnline: false,
  serverHost: '127.0.0.1',
  serverPort: 19128,
  totalUsers: 0,
  totalPlayers: 0,
  onlinePlayers: 0,
  totalClans: 0,
  totalGiftcodes: 0,
  totalItems: 0
})

// Users
const usersLoading = ref(false)
const userKeyword = ref('')
const usersList = ref([])
const usersTotal = ref(0)
const usersPage = ref(0)
const createUserVisible = ref(false)
const newUserForm = reactive({ username: '', password: '', vnd: 100000 })
const topupVisible = ref(false)
const selectedUser = ref(null)
const topupVndDelta = ref(50000)

// Players
const playersLoading = ref(false)
const playerKeyword = ref('')
const playersList = ref([])
const playersTotal = ref(0)
const playersPage = ref(0)
const buffVisible = ref(false)
const selectedPlayer = ref(null)
const buffForm = reactive({ xuDelta: 1000000, luongDelta: 1000, xengDelta: 500, levelSet: null })

// Clans & Giftcodes
const clansLoading = ref(false)
const clansList = ref([])
const giftLoading = ref(false)
const giftcodesList = ref([])
const createGiftVisible = ref(false)
const newGiftForm = reactive({ code: '', num: 100, message: '', data: '[]' })

// Items & Logs
const itemsLoading = ref(false)
const itemKeyword = ref('')
const itemsList = ref([])
const itemsTotal = ref(0)
const itemsPage = ref(0)
const logsLoading = ref(false)
const logFileName = ref('')
const logLines = ref([])

async function fetchOverview() {
  statusLoading.value = true
  try {
    const res = await api.get('/game-avatar/status')
    if (res?.data) Object.assign(overview, res.data)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể tải trạng thái Avatar!')
  } finally {
    statusLoading.value = false
  }
}

async function handleStartServer() {
  startingServer.value = true
  try {
    const res = await api.post('/game-avatar/start-server')
    ElMessage.success(res?.data?.message || 'Đã gửi lệnh bật Server Avatar!')
    setTimeout(fetchOverview, 3500)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể khởi chạy Server Avatar!')
  } finally {
    startingServer.value = false
  }
}

async function handleLaunchClient() {
  if (launchingClient.value) return
  launchingClient.value = true
  try {
    const res = await api.post('/game-avatar/launch-client')
    ElMessage.success(res?.data?.message || 'Đã mở giả lập Game Avatar!')
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể mở giả lập Game Avatar!')
  } finally {
    launchingClient.value = false
  }
}

async function fetchUsers(page = 0) {
  usersLoading.value = true
  usersPage.value = page
  try {
    const res = await api.get('/game-avatar/users', { params: { keyword: userKeyword.value, page, size: 15 } })
    usersList.value = res?.data?.content ?? []
    usersTotal.value = res?.data?.totalElements ?? 0
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Lỗi tải danh sách tài khoản!')
  } finally {
    usersLoading.value = false
  }
}

async function handleCreateUser() {
  submitting.value = true
  try {
    const res = await api.post('/game-avatar/users', newUserForm)
    ElMessage.success(res?.data?.message || 'Tạo tài khoản thành công!')
    createUserVisible.value = false
    newUserForm.username = ''
    newUserForm.password = ''
    fetchUsers(0)
    fetchOverview()
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể tạo tài khoản!')
  } finally {
    submitting.value = false
  }
}

function openTopupModal(row) {
  selectedUser.value = row
  topupVndDelta.value = 50000
  topupVisible.value = true
}

async function handleTopup() {
  if (!selectedUser.value) return
  submitting.value = true
  try {
    const res = await api.post(`/game-avatar/users/${selectedUser.value.id}/topup`, { vndDelta: topupVndDelta.value })
    ElMessage.success(res?.data?.message || 'Nạp VNĐ thành công!')
    topupVisible.value = false
    fetchUsers(usersPage.value)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Lỗi nạp VNĐ!')
  } finally {
    submitting.value = false
  }
}

async function handleToggleLock(row) {
  try {
    const res = await api.patch(`/game-avatar/users/${row.id}/toggle-lock`)
    ElMessage.success(res?.data?.message || 'Đã cập nhật trạng thái!')
    fetchUsers(usersPage.value)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể đổi trạng thái khóa!')
  }
}

async function handleToggleActive(row) {
  try {
    const res = await api.patch(`/game-avatar/users/${row.id}/toggle-active`)
    ElMessage.success(res?.data?.message || 'Đã cập nhật kích hoạt!')
    fetchUsers(usersPage.value)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể đổi kích hoạt!')
  }
}

async function fetchPlayers(page = 0) {
  playersLoading.value = true
  playersPage.value = page
  try {
    const res = await api.get('/game-avatar/players', { params: { keyword: playerKeyword.value, page, size: 15 } })
    playersList.value = res?.data?.content ?? []
    playersTotal.value = res?.data?.totalElements ?? 0
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Lỗi tải danh sách nhân vật!')
  } finally {
    playersLoading.value = false
  }
}

function openBuffModal(row) {
  selectedPlayer.value = row
  buffForm.xuDelta = 1000000
  buffForm.luongDelta = 1000
  buffForm.xengDelta = 500
  buffForm.levelSet = null
  buffVisible.value = true
}

async function handleBuffPlayer() {
  if (!selectedPlayer.value) return
  submitting.value = true
  try {
    const res = await api.post(`/game-avatar/players/${selectedPlayer.value.id}/buff`, buffForm)
    ElMessage.success(res?.data?.message || 'Buff tài sản thành công!')
    buffVisible.value = false
    fetchPlayers(playersPage.value)
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể buff nhân vật!')
  } finally {
    submitting.value = false
  }
}

async function fetchClans(page = 0) {
  clansLoading.value = true
  try {
    const res = await api.get('/game-avatar/clans', { params: { page, size: 15 } })
    clansList.value = res?.data?.content ?? []
  } catch {
    clansList.value = []
  } finally {
    clansLoading.value = false
  }
}

async function fetchGiftcodes(page = 0) {
  giftLoading.value = true
  try {
    const res = await api.get('/game-avatar/giftcodes', { params: { page, size: 15 } })
    giftcodesList.value = res?.data?.content ?? []
  } catch {
    giftcodesList.value = []
  } finally {
    giftLoading.value = false
  }
}

async function handleCreateGiftcode() {
  submitting.value = true
  try {
    const res = await api.post('/game-avatar/giftcodes', newGiftForm)
    ElMessage.success(res?.data?.message || 'Đã phát hành Giftcode!')
    createGiftVisible.value = false
    newGiftForm.code = ''
    fetchGiftcodes(0)
    fetchOverview()
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể phát hành Giftcode!')
  } finally {
    submitting.value = false
  }
}

async function fetchItems(page = 0) {
  itemsLoading.value = true
  itemsPage.value = page
  try {
    const res = await api.get('/game-avatar/items', { params: { keyword: itemKeyword.value, page, size: 20 } })
    itemsList.value = res?.data?.content ?? []
    itemsTotal.value = res?.data?.totalElements ?? 0
  } catch {
    itemsList.value = []
  } finally {
    itemsLoading.value = false
  }
}

async function fetchLogs() {
  logsLoading.value = true
  try {
    const res = await api.get('/game-avatar/logs', { params: { lines: 150 } })
    logFileName.value = res?.data?.fileName ?? ''
    logLines.value = res?.data?.lines ?? []
  } catch {
    logLines.value = []
  } finally {
    logsLoading.value = false
  }
}

function handleTabChange(tabName) {
  if (tabName === 'users' && usersList.value.length === 0) fetchUsers(0)
  if (tabName === 'players' && playersList.value.length === 0) fetchPlayers(0)
  if (tabName === 'clans') {
    fetchClans(0)
    fetchGiftcodes(0)
  }
  if (tabName === 'items' && itemsList.value.length === 0) fetchItems(0)
  if (tabName === 'logs') fetchLogs()
}

onMounted(() => {
  fetchOverview()
  const qTab = route.query.tab
  if (qTab && canManage.value && ['users', 'players', 'clans', 'items', 'logs'].includes(String(qTab))) {
    activeTab.value = String(qTab)
    handleTabChange(activeTab.value)
  }
})
</script>

<style scoped>
.game-avatar-page {
  padding-bottom: 64px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-header-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 18px;
}

.header-title-block {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 300px;
}

.title-icon-badge {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: #ecfdf5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.page-title {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  color: #0f172a;
}

.page-subtitle {
  font-size: 12.5px;
  color: #64748b;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.header-actions .el-button {
  white-space: nowrap;
  height: 32px;
}

.tabs-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 18px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

@media (max-width: 960px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.kpi-card {
  border: 1px solid #f1f5f9;
  border-radius: 10px;
  padding: 14px 16px;
  background: #f8fafc;
}

.kpi-label {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 4px;
}

.kpi-value {
  font-size: 20px;
  font-weight: 700;
}

.kpi-sub {
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 4px;
}

.text-emerald { color: #059669; }
.text-red { color: #dc2626; }
.text-teal { color: #0d9488; }
.text-blue { color: #2563eb; }
.text-slate { color: #0f172a; }

.launch-guide-box {
  border-top: 1px solid #f1f5f9;
  padding-top: 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.guide-left {
  flex: 1 1 420px;
}

.guide-left h3 {
  margin: 0 0 8px;
  font-size: 14.5px;
  color: #0f172a;
}

.guide-left ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: #475569;
  line-height: 1.7;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.pagination-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.total-text {
  font-size: 12.5px;
  color: #64748b;
}

.split-sections {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 960px) {
  .split-sections {
    grid-template-columns: 1fr;
  }
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-header h3 {
  margin: 0;
  font-size: 14px;
  color: #0f172a;
}

.log-console {
  background: #0f172a;
  color: #e2e8f0;
  padding: 14px 16px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.55;
  max-height: 420px;
  overflow: auto;
  margin: 0;
  white-space: pre-wrap;
}

.font-semibold {
  font-weight: 600;
}

.avatar-item-icon {
  width: 28px;
  height: 28px;
  object-fit: contain;
  image-rendering: pixelated;
  vertical-align: middle;
}
</style>
