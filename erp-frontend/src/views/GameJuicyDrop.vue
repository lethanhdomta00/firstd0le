<template>
  <div class="juicy-drop-page">
    <div class="game-topbar">
      <div class="topbar-left">
        <el-button size="small" plain @click="$router.push('/games')">
          ← Kho Game
        </el-button>
        <div class="title-group">
          <span class="game-icon">🍉</span>
          <div>
            <h1 class="game-title">Juicy Drop: Fever Merge</h1>
            <p class="game-sub">Thả &amp; ghép trái cây vật lý 2D — Kích hoạt Fever &amp; Power-Up!</p>
          </div>
        </div>
      </div>

      <div class="topbar-actions">
        <el-button size="small" plain @click="shareGame">
          🔗 Chia sẻ
        </el-button>
        <el-button size="small" plain @click="reloadGame">
          🔄 Chơi lại
        </el-button>
        <el-button size="small" type="primary" @click="toggleFullscreen">
          {{ isFullscreen ? '🗗 Thoát toàn màn hình' : '⛶ Toàn màn hình' }}
        </el-button>
      </div>
    </div>

    <div ref="stageWrapper" class="game-stage-wrapper">
      <iframe
        ref="gameFrame"
        :key="frameKey"
        src="/games/juicy-drop/index.html?v=3"
        class="game-iframe"
        title="Juicy Drop: Fever Merge"
        allow="autoplay; fullscreen"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'

const frameKey = ref(0)
const stageWrapper = ref(null)
const isFullscreen = ref(false)

async function shareGame() {
  const shareUrl = `${window.location.origin}/games/juicy-drop/index.html`
  try {
    await navigator.clipboard.writeText(shareUrl)
    ElMessage.success('Đã copy link chơi game! Gửi cho bạn bè mở chơi ngay nhé!')
  } catch {
    window.prompt('Copy link chia sẻ game:', shareUrl)
  }
}

function reloadGame() {
  frameKey.value += 1
}

async function toggleFullscreen() {
  if (!stageWrapper.value) return
  if (!document.fullscreenElement) {
    await stageWrapper.value.requestFullscreen()
  } else {
    await document.exitFullscreen()
  }
}

function handleFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
})
</script>

<style scoped>
.juicy-drop-page {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: calc(100vh - 112px);
  min-height: 460px;
}

.game-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 280px;
  min-width: 0;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.game-icon {
  font-size: 26px;
  line-height: 1;
}

.game-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}

.game-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748b;
}

.topbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.topbar-actions .el-button {
  height: 32px;
  white-space: nowrap;
}

.game-stage-wrapper {
  flex: 1 1 auto;
  min-height: 400px;
  background: #0f172a;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);
}

.game-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}
</style>
