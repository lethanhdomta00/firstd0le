<template>
  <div class="game-hub-page">
    <!-- Compact Header -->
    <div class="hub-header">
      <div class="hub-title-block">
        <span class="hub-icon-badge">🎮</span>
        <div>
          <h1 class="hub-title">Trung tâm Giải trí &amp; Kho Game Nội bộ</h1>
          <p class="hub-subtitle">Thư giãn sau giờ làm việc — Chơi trực tiếp hoặc quản trị máy chủ tập trung tại một nơi.</p>
        </div>
      </div>

      <div class="hub-controls">
        <el-input
          v-model="searchKeyword"
          size="small"
          placeholder="Tìm tên game..."
          clearable
          style="width: 210px"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-segmented v-model="selectedCategory" :options="categoryOptions" size="small" />
      </div>
    </div>

    <!-- Game Cards Grid -->
    <div class="games-grid">
      <div
        v-for="game in filteredGames"
        :key="game.id"
        class="game-card"
        :class="{ 'is-coming-soon': game.comingSoon }"
      >
        <div class="game-banner" :style="{ background: game.bannerGradient }">
          <span class="game-emoji">{{ game.emoji }}</span>
          <div class="game-badges">
            <span class="cat-pill">{{ game.categoryLabel }}</span>
            <span
              v-if="game.id === 'nso'"
              class="status-pill"
              :class="nsoStatus.serverOnline ? 'online' : 'offline'"
            >
              {{ nsoStatus.serverOnline ? '● ONLINE' : '● OFFLINE' }}
            </span>
            <span
              v-else-if="game.id === 'hso'"
              class="status-pill"
              :class="hsoStatus.serverOnline ? 'online' : 'offline'"
            >
              {{ hsoStatus.serverOnline ? '● ONLINE' : '● OFFLINE' }}
            </span>
            <span
              v-else-if="game.id === 'avatar'"
              class="status-pill"
              :class="avatarStatus.serverOnline ? 'online' : 'offline'"
            >
              {{ avatarStatus.serverOnline ? '● ONLINE' : '● OFFLINE' }}
            </span>
            <span v-else-if="game.comingSoon" class="status-pill soon">Sắp ra mắt</span>
          </div>
        </div>

        <div class="game-body">
          <h3 class="game-name">{{ game.name }}</h3>
          <p class="game-desc">{{ game.description }}</p>

          <div v-if="game.id === 'nso'" class="game-live-stats">
            <span>👤 {{ nsoStatus.totalUsers ?? 0 }} tài khoản</span>
            <span>•</span>
            <span>🟢 {{ nsoStatus.onlineUsers ?? 0 }} đang chơi</span>
            <span>•</span>
            <span>🎒 {{ nsoStatus.totalItems ?? 0 }} vật phẩm</span>
          </div>
          <div v-else-if="game.id === 'hso'" class="game-live-stats">
            <span>👤 {{ hsoStatus.totalUsers ?? 0 }} tài khoản</span>
            <span>•</span>
            <span>⚔️ {{ hsoStatus.totalPlayers ?? 0 }} nhân vật</span>
            <span>•</span>
            <span>🎒 {{ hsoStatus.totalItems ?? 0 }} vật phẩm</span>
          </div>
          <div v-else-if="game.id === 'avatar'" class="game-live-stats">
            <span>👤 {{ avatarStatus.totalUsers ?? 0 }} tài khoản</span>
            <span>•</span>
            <span>🟢 {{ avatarStatus.onlinePlayers ?? 0 }} đang chơi</span>
            <span>•</span>
            <span>🎒 {{ avatarStatus.totalItems ?? 0 }} vật phẩm</span>
          </div>
          <div v-else class="game-live-stats muted">
            <span>{{ game.metaNote }}</span>
          </div>
        </div>

        <div class="game-footer">
          <template v-if="game.id === 'nso'">
            <el-button
              type="primary"
              size="small"
              :loading="launchingNso"
              class="flex-btn"
              @click="launchNso"
            >
              🚀 Mở Game
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              plain
              class="flex-btn"
              @click="$router.push('/game-nso')"
            >
              ⚙️ Quản trị &amp; GM
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              type="warning"
              plain
              @click="$router.push('/game-nso?tab=gm-tools')"
            >
              ⚡ Buff / Bang
            </el-button>
          </template>

          <template v-else-if="game.id === 'hso'">
            <el-button
              type="primary"
              size="small"
              :loading="launchingHso"
              class="flex-btn"
              @click="launchHso"
            >
              🚀 Mở Game
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              plain
              class="flex-btn"
              @click="$router.push('/game-hso')"
            >
              ⚙️ Quản trị &amp; GM
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              type="warning"
              plain
              @click="$router.push('/game-hso?tab=players')"
            >
              ⚡ Buff / Code
            </el-button>
          </template>

          <template v-else-if="game.id === 'avatar'">
            <el-button
              type="primary"
              size="small"
              :loading="launchingAvatar"
              class="flex-btn"
              @click="launchAvatar"
            >
              🚀 Mở Game
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              plain
              class="flex-btn"
              @click="$router.push('/game-avatar')"
            >
              ⚙️ Quản trị &amp; GM
            </el-button>
            <el-button
              v-if="canManage"
              size="small"
              type="warning"
              plain
              @click="$router.push('/game-avatar?tab=players')"
            >
              ⚡ Buff / Code
            </el-button>
          </template>

          <template v-else-if="game.id === 'juicy-drop'">
            <el-button
              type="primary"
              size="small"
              class="flex-btn"
              @click="$router.push('/game-juicy-drop')"
            >
              🚀 Chơi Ngay
            </el-button>
          </template>

          <template v-else>
            <el-button size="small" disabled class="flex-btn">
              ⏳ Đang phát triển
            </el-button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { useAuthStore } from '../store/auth'
import api from '../api'

const authStore = useAuthStore()
const canManage = computed(() => authStore.isAdmin || authStore.user?.role === 'MANAGER')

const searchKeyword = ref('')
const selectedCategory = ref('ALL')
const launchingNso = ref(false)
const launchingHso = ref(false)
const launchingAvatar = ref(false)

const categoryOptions = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'Nhập vai (MMORPG)', value: 'RPG' },
  { label: 'Mini Game', value: 'MINI' }
]

const nsoStatus = reactive({
  serverOnline: false,
  totalUsers: 0,
  onlineUsers: 0,
  totalItems: 0
})

const hsoStatus = reactive({
  serverOnline: false,
  totalUsers: 0,
  totalPlayers: 0,
  totalItems: 0
})

const avatarStatus = reactive({
  serverOnline: false,
  totalUsers: 0,
  onlinePlayers: 0,
  totalItems: 0
})

// Danh mục Game mở rộng linh hoạt: sau này thêm game mới chỉ cần thêm 1 object vào đây!
const gamesCatalog = [
  {
    id: 'nso',
    name: 'Ninja School Online (NSO)',
    category: 'RPG',
    categoryLabel: 'MMORPG Java',
    emoji: '🥷',
    bannerGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #0ea5e9 100%)',
    description: 'Phiên bản Private Server riêng cho nội bộ: Hỗ trợ mở Client nhanh, quản trị tài khoản, túi đồ, buff chỉ số & bang hội Realtime.',
    comingSoon: false
  },
  {
    id: 'hso',
    name: 'Hiệp Sĩ Online (HSO)',
    category: 'RPG',
    categoryLabel: 'MMORPG Java',
    emoji: '⚔️',
    bannerGradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #ec4899 100%)',
    description: 'Máy chủ Hiệp Sĩ Online (Port 19129): Quản lý tài khoản, buff Vàng/Kim Cương/Level nhân vật, bang hội & phát hành Giftcode.',
    comingSoon: false
  },
  {
    id: 'avatar',
    name: 'Avatar 2D (Thành Phố Diệu Kỳ)',
    category: 'RPG',
    categoryLabel: 'MMORPG Java',
    emoji: '🌱',
    bannerGradient: 'linear-gradient(135deg, #065f46 0%, #059669 55%, #14b8a6 100%)',
    description: 'Máy chủ Avatar 2D (Port 19128): Nông trại, kết hôn, mini-game, quản lý tài khoản, buff Xu/Lượng/Xèng & Giftcode.',
    comingSoon: false
  },
  {
    id: 'juicy-drop',
    name: 'Juicy Drop: Fever Merge',
    category: 'MINI',
    categoryLabel: 'Puzzle Vật Lý 2D',
    emoji: '🍉',
    bannerGradient: 'linear-gradient(135deg, #be123c 0%, #f97316 55%, #facc15 100%)',
    description: 'Game thả & ghép trái cây vật lý 2D siêu cuốn: Combo Fever, Power-Up (Shake, Bomb, Upgrade) và bảng xếp hạng.',
    metaNote: 'Chơi trực tiếp trên trình duyệt • Hỗ trợ Mobile & Desktop',
    comingSoon: false
  },
  {
    id: 'lucky-wheel',
    name: 'Vòng Quay May Mắn Nội Bộ',
    category: 'MINI',
    categoryLabel: 'Mini Game Web',
    emoji: '🎡',
    bannerGradient: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 60%, #f59e0b 100%)',
    description: 'Quay thưởng điểm tích lũy, voucher ăn trưa, quà tặng cuối tuần dành riêng cho nhân viên ERP Cloud.',
    metaNote: 'Dự kiến mở khóa ở bản cập nhật tới',
    comingSoon: true
  },
  {
    id: 'caro-arena',
    name: 'Đấu Trường Cờ Caro (Realtime)',
    category: 'MINI',
    categoryLabel: 'Đối kháng 1v1',
    emoji: '♟️',
    bannerGradient: 'linear-gradient(135deg, #064e3b 0%, #059669 60%, #10b981 100%)',
    description: 'Thách đấu đồng nghiệp qua WebSocket STOMP thời gian thực, lưu bảng xếp hạng ELO nội bộ.',
    metaNote: 'Dự kiến mở khóa ở bản cập nhật tới',
    comingSoon: true
  }
]

const filteredGames = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  return gamesCatalog.filter(g => {
    const matchCat = selectedCategory.value === 'ALL' || g.category === selectedCategory.value
    const matchKw = !kw || g.name.toLowerCase().includes(kw) || g.description.toLowerCase().includes(kw)
    return matchCat && matchKw
  })
})

async function fetchNsoStatus() {
  try {
    const res = await api.get('/game-nso/status')
    if (res?.data) Object.assign(nsoStatus, res.data)
  } catch {
    // Bỏ qua nếu server chưa kết nối
  }
}

async function launchNso() {
  if (launchingNso.value) return
  launchingNso.value = true
  try {
    const res = await api.post('/game-nso/launch-client')
    ElMessage.success(res?.data?.message || 'Đã mở giả lập Game NSO!')
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể mở Game NSO!')
  } finally {
    launchingNso.value = false
  }
}

async function launchHso() {
  if (launchingHso.value) return
  launchingHso.value = true
  try {
    const res = await api.post('/game-hso/launch-client')
    ElMessage.success(res?.data?.message || 'Đã mở giả lập Game HSO!')
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể mở Game HSO!')
  } finally {
    launchingHso.value = false
  }
}

async function fetchHsoStatus() {
  try {
    const res = await api.get('/game-hso/status')
    if (res?.data) Object.assign(hsoStatus, res.data)
  } catch {
    // Bỏ qua nếu server chưa kết nối
  }
}

async function fetchAvatarStatus() {
  try {
    const res = await api.get('/game-avatar/status')
    if (res?.data) Object.assign(avatarStatus, res.data)
  } catch {
    // Bỏ qua nếu server chưa kết nối
  }
}

async function launchAvatar() {
  if (launchingAvatar.value) return
  launchingAvatar.value = true
  try {
    const res = await api.post('/game-avatar/launch-client')
    ElMessage.success(res?.data?.message || 'Đã mở giả lập Game Avatar!')
  } catch (err) {
    ElMessage.error(err?.response?.data?.message || 'Không thể mở Game Avatar!')
  } finally {
    launchingAvatar.value = false
  }
}

onMounted(() => {
  fetchNsoStatus()
  fetchHsoStatus()
  fetchAvatarStatus()
})
</script>

<style scoped>
.game-hub-page {
  padding-bottom: 48px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hub-header {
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

.hub-title-block {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 280px;
}

.hub-icon-badge {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #eff6ff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.hub-title {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  color: #0f172a;
}

.hub-subtitle {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #64748b;
}

.hub-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.games-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1120px) {
  .games-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .games-grid {
    grid-template-columns: 1fr;
  }
}

.game-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.game-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px -8px rgba(15, 23, 42, 0.12);
}

.game-card.is-coming-soon {
  opacity: 0.82;
}

.game-banner {
  height: 110px;
  padding: 14px 16px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  position: relative;
}

.game-emoji {
  font-size: 44px;
  line-height: 1;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.25));
  align-self: center;
}

.game-badges {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.cat-pill {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
  backdrop-filter: blur(6px);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 99px;
}

.status-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 99px;
}

.status-pill.online {
  background: #dcfce7;
  color: #166534;
}

.status-pill.offline {
  background: #fee2e2;
  color: #991b1b;
}

.status-pill.soon {
  background: rgba(15, 23, 42, 0.45);
  color: #f8fafc;
}

.game-body {
  padding: 14px 16px 10px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.game-name {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.game-desc {
  margin: 0;
  font-size: 12.5px;
  color: #475569;
  line-height: 1.5;
}

.game-live-stats {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.game-live-stats.muted {
  color: #94a3b8;
  font-weight: 500;
}

.game-footer {
  padding: 10px 16px 14px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.flex-btn {
  flex: 1 1 auto;
}
</style>
