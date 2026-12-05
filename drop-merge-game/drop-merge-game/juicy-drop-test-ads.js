/**
 * ============================================================================
 * Juicy Drop — Module quảng cáo test (MIỄN PHÍ 100%)
 * ----------------------------------------------------------------------------
 * Mục đích:
 *  - Thử nghiệm toàn bộ luồng quảng cáo thưởng (Rewarded Ad) mà KHÔNG cần
 *    tài khoản quảng cáo, KHÔNG cần tên miền riêng, KHÔNG tốn tiền.
 *  - Người chơi bấm nút -> hiện "video quảng cáo" giả đếm ngược 5 giây
 *    -> xem hết thì nhận thưởng, đóng giữa chừng thì không có thưởng.
 *
 * Cách dùng (3 bước):
 *  1. Copy file này vào cùng thư mục với index.html của game.
 *  2. Chèn vào index.html, ngay trước thẻ </body>:
 *         <script src="./juicy-drop-test-ads.js"></script>
 *  3. Gọi hàm JuicyAds.showRewardedAd() tại các điểm cần quảng cáo
 *     trong game (xem ví dụ ở cuối file).
 *
 * Khi gắn quảng cáo THẬT (AdSense / CrazyGames / GameDistribution...):
 *  - Chỉ cần sửa phần bên trong hàm JuicyAds._showTestAd() ở dưới.
 *  - Giữ nguyên tên hàm showRewardedAd() và các callback, code game
 *    không cần sửa gì thêm.
 *
 * Ghi chú:
 *  - File này là JavaScript thuần, không cần thư viện ngoài, không cần
 *    build. Chạy được với mọi game web.
 *  - Mọi chữ trong giao diện quảng cáo test đều là tiếng Việt.
 * ============================================================================
 */
(function () {
  'use strict';

  /* ============================ CẤU HÌNH ============================ */
  var CONFIG = {
    // Thời lượng "video quảng cáo" giả (giây). Quảng cáo thật thường 15-30s,
    // nhưng để test thì để 5s cho nhanh.
    adDurationSeconds: 5,

    // Thời gian chờ giữa 2 lần xem quảng cáo ở cùng 1 vị trí (giây).
    // Để test thì để 0 (xem liên tục được). Khi lên thật nên để 1800 (30 phút).
    cooldownSeconds: 0,

    // Bật = giả lập lỗi tải quảng cáo (để test trường hợp không có quảng cáo).
    simulateFailure: false,

    // Tên các vị trí đặt quảng cáo trong game.
    placements: {
      revive: 'Hồi sinh sau khi thua',
      double_coins: 'Nhân đôi xu cuối ván',
      shake: 'Lắc hũ thêm 1 lượt',
      chest: 'Mở rương quà'
    }
  };

  /* ============================ TRẠNG THÁI ============================ */
  // Lưu thời gian xem quảng cáo gần nhất của từng vị trí (để tính cooldown).
  var lastShownAt = {};

  /* ============================ GIAO DIỆN (CSS) ============================ */
  // CSS được chèn tự động, không cần thêm file riêng.
  var CSS =
    '.jd-ad-overlay{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);' +
    'display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;}' +
    '.jd-ad-box{width:min(90vw,360px);max-height:90dvh;overflow-y:auto;background:#1c1c28;border-radius:14px;' +
    'color:#fff;box-shadow:0 8px 40px rgba(0,0,0,.6);}' +
    '.jd-ad-video{position:relative;height:145px;display:flex;align-items:center;justify-content:center;' +
    'font-size:48px;background:linear-gradient(135deg,#ff9a3d,#ff5e7a,#8b5cf6,#22c55e);' +
    'background-size:300% 300%;animation:jd-ad-bg 6s ease infinite;}' +
    '@keyframes jd-ad-bg{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}' +
    '.jd-ad-badge{position:absolute;top:10px;left:10px;background:#000a;color:#ffd166;' +
    'font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;}' +
    '.jd-ad-timer{position:absolute;top:10px;right:10px;background:#000a;color:#fff;' +
    'font-size:12px;font-weight:700;padding:4px 10px;border-radius:20px;}' +
    '.jd-ad-body{padding:12px 14px;text-align:center;}' +
    '.jd-ad-title{font-size:15px;font-weight:700;margin:0 0 4px;}' +
    '.jd-ad-desc{font-size:13px;color:#c9c9d6;margin:0 0 10px;}' +
    '.jd-ad-progress{height:7px;background:#33334d;border-radius:99px;overflow:hidden;margin-bottom:10px;}' +
    '.jd-ad-progress-bar{height:100%;width:0%;background:#22c55e;border-radius:99px;transition:width .2s linear;}' +
    '.jd-ad-btn{width:100%;padding:10px;border:0;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;}' +
    '.jd-ad-btn-reward{background:#22c55e;color:#fff;}' +
    '.jd-ad-btn-reward:disabled{background:#55556e;color:#aaa;cursor:not-allowed;}' +
    '.jd-ad-btn-close{background:transparent;color:#aaa;margin-top:8px;font-size:14px;}' +
    '.jd-ad-note{font-size:12px;color:#8888a0;margin-top:10px;}';

  function injectCSS() {
    if (document.getElementById('jd-ad-style')) return;
    var style = document.createElement('style');
    style.id = 'jd-ad-style';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  /* ============================ HÀM PHỤ ============================ */
  function nowSeconds() {
    return Math.floor(Date.now() / 1000);
  }

  // Xáo trộn emoji trái cây cho "video" giả thêm sinh động.
  var FRUITS = ['🍉', '🍓', '🍊', '🍋', '🍇', '🥝', '🍑', '🍍', '🥥'];

  /* ============================ MODULE CHÍNH ============================ */
  var JuicyAds = {
    config: CONFIG,

    /**
     * Hiển thị quảng cáo thưởng (bản TEST).
     *
     * @param {string} placement - Vị trí đặt quảng cáo: 'revive' | 'double_coins' | 'shake' | 'chest'
     * @param {Object} callbacks
     * @param {Function} callbacks.onReward - Gọi khi xem hết quảng cáo -> TRẢ THƯỞNG TẠI ĐÂY.
     * @param {Function} [callbacks.onClose] - Gọi khi người chơi đóng quảng cáo giữa chừng (không thưởng).
     * @param {Function} [callbacks.onError] - Gọi khi không xem được (cooldown / lỗi tải). Nhận object { code, message }.
     *
     * Ví dụ:
     *   JuicyAds.showRewardedAd('revive', {
     *     onReward: function () { revivePlayer(); },
     *     onClose: function () { console.log('Đóng sớm, không hồi sinh'); },
     *     onError: function (e) { alert(e.message); }
     *   });
     */
    showRewardedAd: function (placement, callbacks) {
      callbacks = callbacks || {};
      injectCSS();

      // 1. Kiểm tra vị trí hợp lệ.
      if (!CONFIG.placements[placement]) {
        var err1 = { code: 'INVALID_PLACEMENT', message: 'Vị trí quảng cáo không hợp lệ: ' + placement };
        console.warn('[JuicyAds]', err1.message);
        if (callbacks.onError) callbacks.onError(err1);
        return;
      }

      // 2. Kiểm tra cooldown.
      var last = lastShownAt[placement] || 0;
      var passed = nowSeconds() - last;
      if (passed < CONFIG.cooldownSeconds) {
        var remain = CONFIG.cooldownSeconds - passed;
        var err2 = { code: 'COOLDOWN', message: 'Thử lại sau ' + remain + ' giây nhé!' };
        if (callbacks.onError) callbacks.onError(err2);
        return;
      }

      // 3. Giả lập lỗi tải quảng cáo (chỉ khi bật CONFIG.simulateFailure).
      if (CONFIG.simulateFailure) {
        var err3 = { code: 'NO_AD', message: 'Hiện chưa có quảng cáo, thử lại sau nhé!' };
        console.warn('[JuicyAds] Giả lập lỗi tải quảng cáo.');
        if (callbacks.onError) callbacks.onError(err3);
        return;
      }

      // 4. Hiển thị quảng cáo test. Khi gắn quảng cáo THẬT, thay đoạn này
      //    bằng lời gọi SDK thật, ví dụ: RealAdsSDK.showRewardedAd(...).
      this._showTestAd(placement, callbacks);
      lastShownAt[placement] = nowSeconds();
    },

    /**
     * Quảng cáo TEST (nội bộ, không gọi ra ngoài).
     * Khi gắn quảng cáo thật: giữ nguyên tên hàm showRewardedAd(), chỉ thay
     * phần thân hàm này bằng code gọi SDK thật.
     */
    _showTestAd: function (placement, callbacks) {
      var duration = CONFIG.adDurationSeconds;
      var remaining = duration;
      var rewarded = false;

      // Tạo overlay.
      var overlay = document.createElement('div');
      overlay.className = 'jd-ad-overlay';
      overlay.innerHTML =
        '<div class="jd-ad-box">' +
          '<div class="jd-ad-video">' +
            '<span class="jd-ad-badge">QUẢNG CÁO TEST</span>' +
            '<span class="jd-ad-timer"></span>' +
            '<span class="jd-ad-fruit">🍉</span>' +
          '</div>' +
          '<div class="jd-ad-body">' +
            '<p class="jd-ad-title">Xem quảng cáo để nhận thưởng</p>' +
            '<p class="jd-ad-desc">' + CONFIG.placements[placement] + '</p>' +
            '<div class="jd-ad-progress"><div class="jd-ad-progress-bar"></div></div>' +
            '<button class="jd-ad-btn jd-ad-btn-reward" disabled>Nhận thưởng sau <span class="jd-ad-count">5</span>s</button>' +
            '<button class="jd-ad-btn jd-ad-btn-close">Đóng</button>' +
            '<p class="jd-ad-note">Đây là quảng cáo thử nghiệm, không phải quảng cáo thật.</p>' +
          '</div>' +
        '</div>';

      document.body.appendChild(overlay);

      var timerEl = overlay.querySelector('.jd-ad-timer');
      var countEl = overlay.querySelector('.jd-ad-count');
      var rewardBtn = overlay.querySelector('.jd-ad-btn-reward');
      var closeBtn = overlay.querySelector('.jd-ad-btn-close');
      var progressBar = overlay.querySelector('.jd-ad-progress-bar');
      var fruitEl = overlay.querySelector('.jd-ad-fruit');

      function close() {
        clearInterval(tick);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }

      // Đếm ngược + đổi emoji trái cây cho vui mắt.
      var fruitIndex = 0;
      var tick = setInterval(function () {
        remaining -= 0.2;
        var elapsed = duration - Math.max(remaining, 0);
        progressBar.style.width = Math.min((elapsed / duration) * 100, 100) + '%';
        timerEl.textContent = 'Còn ' + Math.ceil(Math.max(remaining, 0)) + 's';
        countEl.textContent = Math.ceil(Math.max(remaining, 0));
        fruitIndex = (fruitIndex + 1) % FRUITS.length;
        fruitEl.textContent = FRUITS[fruitIndex];

        if (remaining <= 0) {
          clearInterval(tick);
          timerEl.textContent = 'Xong!';
          rewardBtn.disabled = false;
          rewardBtn.textContent = '🎁 Nhận thưởng ngay';
        }
      }, 200);

      // Xem hết -> nhận thưởng.
      rewardBtn.addEventListener('click', function () {
        if (rewarded) return;
        rewarded = true;
        close();
        console.log('[JuicyAds] Đã xem hết quảng cáo:', placement);
        if (callbacks.onReward) callbacks.onReward();
      });

      // Đóng giữa chừng -> không thưởng.
      closeBtn.addEventListener('click', function () {
        close();
        console.log('[JuicyAds] Đóng quảng cáo giữa chừng, không thưởng:', placement);
        if (callbacks.onClose) callbacks.onClose();
      });
    }
  };

  // Cho game gọi toàn cục: JuicyAds.showRewardedAd(...)
  window.JuicyAds = JuicyAds;
})();

/* ============================================================================
   VÍ DỤ TÍCH HỢP VÀO GAME (copy các đoạn dưới đây vào đúng chỗ trong code game)
   ----------------------------------------------------------------------------

   1) HỒI SINH SAU KHI THUA (màn hình Game Over, nút "Xem quảng cáo để hồi sinh"):
   --------------------------------------------------------------------------------
   JuicyAds.showRewardedAd('revive', {
     onReward: function () {
       revivePlayer(); // <-- thay bằng hàm hồi sinh thật của game
     },
     onClose: function () {
       // Người chơi đóng sớm -> ở lại màn hình Game Over, không hồi sinh.
     },
     onError: function (e) {
       alert(e.message); // VD: "Thử lại sau 120 giây nhé!"
     }
   });

   2) NHÂN ĐÔI XU CUỐI VÁN (màn hình kết thúc, nút "x2 xu"):
   --------------------------------------------------------------------------------
   JuicyAds.showRewardedAd('double_coins', {
     onReward: function () {
       coinsEarned = coinsEarned * 2; // <-- thay bằng biến xu thật của game
       updateCoinDisplay();
     },
     onError: function (e) { alert(e.message); }
   });

   3) LẮC HŨ THÊM 1 LƯỢT (nút "Lắc hũ 🎬AD" đã có sẵn trong game):
   --------------------------------------------------------------------------------
   JuicyAds.showRewardedAd('shake', {
     onReward: function () {
       shakeJar(); // <-- thay bằng hàm lắc hũ thật của game
     },
     onError: function (e) { alert(e.message); }
   });

   4) MỞ RƯƠNG QUÀ (nếu sau này có rương):
   --------------------------------------------------------------------------------
   JuicyAds.showRewardedAd('chest', {
     onReward: function () {
       openChest(); // <-- thay bằng hàm mở rương thật của game
     },
     onError: function (e) { alert(e.message); }
   });

   ----------------------------------------------------------------------------
   KHI GẮN QUẢNG CÁO THẬT, CHỈ CẦN LÀM 2 VIỆC:
   - Sửa hàm JuicyAds._showTestAd() thành lời gọi SDK thật, giữ nguyên
     tên hàm showRewardedAd() và các callback (onReward / onClose / onError).
   - Đổi CONFIG.cooldownSeconds từ 0 thành 1800 (30 phút) để tránh bị farm.
   - Code game ở 4 ví dụ trên KHÔNG cần sửa gì thêm.
   ============================================================================
 */
