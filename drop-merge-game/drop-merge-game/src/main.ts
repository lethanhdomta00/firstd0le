import './styles/main.css';
import { GameEngine } from './game/GameEngine';
import { createPlatformAdapter } from './platform';
import { AssetLoader } from './render/AssetLoader';
import { getAgeConsent } from './core/Telemetry';
import { HudOverlay } from './ui/HudOverlay';

async function bootstrap(): Promise<void> {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // ignore SW registration failure in restricted environments
    });
  }
  const appRoot = document.getElementById('app');
  if (!appRoot) {
    throw new Error('Missing #app root element');
  }

  const splashEl = document.getElementById('loading-splash');
  const splashBar = document.getElementById('splash-progress-fill');
  const hideSplash = () => {
    if (!splashEl) return;
    splashEl.classList.add('splash--hidden');
    window.setTimeout(() => splashEl.remove(), 320);
  };

  try {
    const platform = await createPlatformAdapter();
    platform.loadingStart();

    const assets = new AssetLoader();
    await assets.loadInitial((ratio) => {
      if (splashBar) {
        splashBar.style.width = `${Math.round(ratio * 100)}%`;
      }
    });

    platform.loadingStop();
    platform.markReady();

    let engine!: GameEngine;

    const hud = new HudOverlay(appRoot, {
      onRestart: () => engine.startNewRun(true),
      onPlayAgainAfterGameOver: () => {
        void engine.restartAfterGameOver();
      },
      onUseShake: () => {
        void engine.useShakePowerUp();
      },
      onUseBomb: () => {
        engine.useBombPowerUp();
      },
      onUseUpgrade: () => {
        engine.useUpgradePowerUp();
      },
      onUseWild: () => {
        engine.useWildOrbPowerUp();
      },
      onUseFreeze: () => {
        engine.useFreezePowerUp();
      },
      onUseSwap: () => {
        engine.useSwapPowerUp();
      },
      onUseMagnet: () => {
        engine.useMagnetPowerUp();
      },
      onUsePowerUp: (id) => {
        engine.usePowerUp(id);
      },
      onSetLoadout: (ids) => {
        engine.setLoadout(ids);
      },
      onClaimFloatingGift: () => {
        engine.claimFloatingGift();
      },
      onOpenChestAd: () => {
        void engine.openRewardChestAd();
      },
      onSelectGameMode: (mode, challengeCfg) => {
        engine.setGameMode(mode, challengeCfg);
      },
      onSelectAvatarFrame: (id) => {
        engine.selectOrBuyAvatarFrame(id);
      },
      onClaimStreak: () => {
        engine.claimDailyStreak();
      },
      onClaimMission: (id) => {
        engine.claimDailyMission(id);
      },
      onSelectTheme: (id) => {
        engine.selectOrBuyTheme(id);
      },
      onSelectFrame: (id) => {
        engine.selectOrBuyFrame(id);
      },
      onUseRevive: () => {
        void engine.useReviveAd();
      },
      onUseDoubleCoins: () => {
        void engine.useDoubleCoinsAd();
      },
      onOpenSettings: () => {
        hud.syncSettingsInputs(engine.getSettings(), engine.getPlayerName());
        engine.setPaused(true);
      },
      onCloseSettings: () => engine.setPaused(false),
      onUpdateSettings: (patch) => {
        engine.updateSettings(patch);
        hud.syncSettingsInputs(engine.getSettings(), engine.getPlayerName());
      },
      onSetPlayerName: (name) => {
        const finalName = engine.setPlayerName(name);
        hud.syncSettingsInputs(engine.getSettings(), finalName);
      },
      onSignInProvider: (provider) => {
        void engine.signInWithProvider(provider);
      },
      onSignInGuest: () => {
        void engine.signInAsGuest();
      },
      onSignOut: () => {
        void engine.signOutAccount();
      },
      onFetchGlobalLeaderboard: (mode) => engine.fetchGlobalLeaderboard(mode),
      onUiClick: () => {
        engine.unlockAudio();
        engine.playUiClick();
      },
    });

    engine = new GameEngine(hud.gameCanvas, hud.bgCanvas, assets, platform, (snap) => hud.update(snap));
    hud.applyLanguage(engine.getLanguage());
    hud.syncSettingsInputs(engine.getSettings(), engine.getPlayerName());

    hideSplash();

    if (engine.needsPlayerName()) {
      engine.setPaused(true);
      hud.openWelcomeModal();
    } else if (!getAgeConsent()) {
      engine.setPaused(true);
    }

    let activePointerId: number | null = null;

    hud.gameCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      engine.unlockAudio();
      activePointerId = e.pointerId;
      hud.gameCanvas.setPointerCapture(e.pointerId);
      const isTouch = e.pointerType !== 'mouse';
      engine.setPointerFromClient(e.clientX, e.clientY, isTouch);
      if (!isTouch) {
        engine.tryDrop();
      }
    });

    hud.gameCanvas.addEventListener('pointermove', (e) => {
      const isTouch = e.pointerType !== 'mouse';
      if (!isTouch || e.pointerId === activePointerId) {
        engine.setPointerFromClient(e.clientX, e.clientY, isTouch);
      }
    });

    hud.gameCanvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      if (e.pointerType !== 'mouse') {
        engine.setPointerFromClient(e.clientX, e.clientY, true);
        engine.tryDrop();
      }
    });

    hud.gameCanvas.addEventListener('pointercancel', (e) => {
      if (e.pointerId === activePointerId) {
        activePointerId = null;
      }
    });

    hud.gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        engine.nudgeAim(-18);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        engine.nudgeAim(18);
      } else if (e.code === 'Space') {
        e.preventDefault();
        engine.unlockAudio();
        engine.tryDrop();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        engine.startNewRun(true);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        const s = engine.getSettings();
        const muteAll = s.sfxEnabled || s.bgmEnabled;
        engine.updateSettings({ sfxEnabled: !muteAll, bgmEnabled: !muteAll });
        hud.syncSettingsInputs(engine.getSettings(), engine.getPlayerName());
      }
    });

    window.addEventListener('resize', () => engine.resize());

    engine.start();
  } catch (err) {
    console.error('[JuicyDrop] Bootstrap error:', err);
    hideSplash();
  }
}

void bootstrap();
