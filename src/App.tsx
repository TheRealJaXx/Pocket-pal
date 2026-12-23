import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CornerUpLeft,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Moon,
  Music,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BALANCE, FOOD_CATALOG } from './core/BalanceConfig';
import {
  adoptPetInSlot,
  advanceSimulation,
  buyShopItem,
  claimGoal,
  cleanPoop,
  clearTestPoop,
  completeMiniGame,
  curePetInstantly,
  fastForwardHours,
  feedPet,
  getActivePet,
  giveMedicine,
  hatchActiveEggNow,
  hirePetSitter,
  isSitterActive,
  patPet,
  resetSitterHireCount,
  rewardMusicMoment,
  sendSitterHome,
  setActivePetStage,
  setActivePetStat,
  setCoins,
  toggleSleep,
  triggerTestPoop,
  triggerTestSickness,
  updateSettings,
} from './core/PetSimulation';
import { SaveManager } from './core/SaveManager';
import { MUSIC_TRACKS, SoundFX } from './core/SoundFX';
import { SpeciesRegistry } from './core/SpeciesRegistry';
import type {
  ActiveOverlayEffect,
  ConsoleIconId,
  ConsoleMode,
  FoodCategory,
  GameState,
  MusicTrackId,
  OfflineSummary,
  SpeciesId,
} from './core/types';
import {
  LcdBoneCatch,
  LcdFeedPanel,
  LcdFetchJump,
  LcdGameResult,
  LcdHealthPanel,
  LcdMusicOverlay,
  LcdPlayPicker,
  LcdShopPanel,
  LcdSitterPanel,
  LcdStatsPanel,
  getShopEntries,
  type MiniGameSummary,
  type ShopTabId,
} from './components/ConsoleOverlays';
import { EDU_GAMES, EducationHub, type EduGameId } from './components/EducationPuzzles';
import { LcdCareScene, type CareSceneSpec } from './components/LcdCareScene';
import { LcdViewport } from './components/LcdViewport';
import { GoalsView } from './components/GoalsView';
import { AlbumView, JournalView } from './components/JournalAlbumView';
import { HiddenTestMenu } from './components/SettingsView';
import { PetSlotsModal } from './components/StatsAndFeed';

// 10 console icons arranged Top (5) & Bottom (5) directly on the console screen
const TOP_ICONS: Array<{ id: ConsoleIconId; label: string; icon: typeof Utensils; activeColor: string }> = [
  { id: 'FEED', label: 'Feed', icon: Utensils, activeColor: '#e87f55' },
  { id: 'PLAY', label: 'Play', icon: Gamepad2, activeColor: '#76b86f' },
  { id: 'LEARN', label: 'Education', icon: GraduationCap, activeColor: '#69a7bd' },
  { id: 'MUSIC', label: 'Music', icon: Music, activeColor: '#c9a354' },
  { id: 'SHOP', label: 'Shop', icon: ShoppingBag, activeColor: '#df8c96' },
];

const BOTTOM_ICONS: Array<{ id: ConsoleIconId; label: string; icon: typeof Utensils; activeColor: string }> = [
  { id: 'HEALTH', label: 'Health', icon: HeartPulse, activeColor: '#e06b60' },
  { id: 'CLEAN', label: 'Clean', icon: Sparkles, activeColor: '#6cb8c4' },
  { id: 'STATS', label: 'Stats', icon: BarChart3, activeColor: '#b3a1d9' },
  { id: 'SLEEP', label: 'Sleep', icon: Moon, activeColor: '#8aa4d6' },
  { id: 'SITTER', label: 'Sitter', icon: ShieldCheck, activeColor: '#7eb88c' },
];

const ALL_CONSOLE_ICONS = [...TOP_ICONS, ...BOTTOM_ICONS];
const SITTER_ICON_IDX = ALL_CONSOLE_ICONS.findIndex((i) => i.id === 'SITTER');

type CheatButton = 'LEFT' | 'RIGHT' | 'BACK' | 'OK';
const CHEAT_SEQUENCE: readonly CheatButton[] = [
  'LEFT', 'RIGHT', 'BACK', 'BACK', 'BACK',
  'LEFT', 'RIGHT', 'BACK', 'BACK', 'BACK',
  'LEFT', 'RIGHT', 'OK', 'OK',
];
const CHEAT_TIMEOUT_MS = 5000;

export default function App() {
  const initialLoadRef = useRef<{ state: GameState; summary: OfflineSummary | null } | null>(null);
  if (initialLoadRef.current === null) {
    const loaded = SaveManager.load();
    SoundFX.enabled = loaded.state.settings.soundEnabled;
    if (!loaded.isFresh && loaded.elapsedSeconds > 1) {
      const res = advanceSimulation(loaded.state, loaded.elapsedSeconds, Date.now(), true);
      SaveManager.save(res.state);
      initialLoadRef.current = { state: res.state, summary: res.summary };
    } else {
      initialLoadRef.current = { state: loaded.state, summary: null };
    }
  }

  const [gameState, setGameState] = useState<GameState>(initialLoadRef.current.state);

  // Console state machine
  const [selectedIconIdx, setSelectedIconIdx] = useState(0);
  const [consoleMode, setConsoleMode] = useState<ConsoleMode>('HOME');
  const [feedCategory, setFeedCategory] = useState<FoodCategory | null>(null);
  const [shopTab, setShopTab] = useState<ShopTabId>('food');
  const [subIdx, setSubIdx] = useState(0);
  const [playingGame, setPlayingGame] = useState<'none' | 'boneCatch' | 'fetchJump'>('none');
  const [gameDir, setGameDir] = useState<-1 | 0 | 1>(0);
  const [jumpSignal, setJumpSignal] = useState(0);
  const [lastGameResult, setLastGameResult] = useState<MiniGameSummary | null>(null);
  const [gameSummaryOpen, setGameSummaryOpen] = useState<MiniGameSummary | null>(null);

  const [activeTrack, setActiveTrack] = useState<MusicTrackId | null>(null);
  const [musicBeatSignal, setMusicBeatSignal] = useState(0);

  const [showSlots, setShowSlots] = useState(false);
  const [showDiary, setShowDiary] = useState(false);
  const [showTestMenu, setShowTestMenu] = useState(false);
  const [diaryTab, setDiaryTab] = useState<'goals' | 'album' | 'journal'>('goals');
  const [toast, setToast] = useState<string | null>(null);
  const [activeEffect, setActiveEffect] = useState<ActiveOverlayEffect | null>(null);
  const [careScene, setCareScene] = useState<CareSceneSpec | null>(null);
  const [eduGame, setEduGame] = useState<EduGameId | null>(null);
  const [greetSignal, setGreetSignal] = useState(0);
  const [offlineBanner, setOfflineBanner] = useState<OfflineSummary | null>(initialLoadRef.current.summary);
  const toastTimerRef = useRef<number | null>(null);
  const lastTickMsRef = useRef<number>(Date.now());
  const lastHealthAnimMsRef = useRef<number>(0);
  const cheatProgressRef = useRef<number>(0);
  const cheatLastAtRef = useRef<number>(0);

  const pet = getActivePet(gameState);
  const species = SpeciesRegistry.get(pet.speciesId);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const triggerEffect = useCallback(
    (
      type: ActiveOverlayEffect['type'],
      durationMs = 1100,
      label?: string,
      subtype?: ActiveOverlayEffect['subtype']
    ) => {
      setActiveEffect({
        id: `eff_${Date.now()}_${Math.random()}`,
        type,
        subtype,
        startedAt: Date.now(),
        durationMs,
        label,
      });
    },
    []
  );

  const commitState = useCallback((next: GameState) => {
    setGameState(next);
    SaveManager.save(next);
  }, []);

  useEffect(() => {
    setGreetSignal((s) => s + 1);
    return () => SoundFX.stopMusic();
  }, []);

  // Real-time simulation tick using true elapsed wall-clock time since previous tick
  useEffect(() => {
    lastTickMsRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsedSec = Math.max(0, (now - lastTickMsRef.current) / 1000);
      lastTickMsRef.current = now;
      if (elapsedSec <= 0) return;

      setGameState((prev) => {
        const res = advanceSimulation(prev, elapsedSec, now, false);
        if (res.hatchedPetIds.length > 0) {
          SoundFX.hatch();
          triggerEffect('hatch_burst', 1700);
          flashToast('Your egg hatched into a Baby Pup!');
          SaveManager.save(res.state);
        } else if (res.birthdayPets.length > 0) {
          const b = res.birthdayPets[0];
          SoundFX.hatch();
          triggerEffect('level_up', 1700);
          flashToast(`Happy Birthday, ${b.name}! Turned ${b.years}!`);
          SaveManager.save(res.state);
        }
        return res.state;
      });
    }, BALANCE.TICK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [flashToast, triggerEffect]);

  // Auto-save on tab hide / close
  useEffect(() => {
    const saveNow = () => SaveManager.save(gameState);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('beforeunload', saveNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', saveNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [gameState]);

  const sitterOn = isSitterActive(gameState);

  const notifySitterLocked = useCallback(() => {
    flashToast(`The sitter is looking after ${pet.name}`);
  }, [flashToast, pet.name]);

  const resetCheatSequence = useCallback(() => {
    cheatProgressRef.current = 0;
    cheatLastAtRef.current = 0;
  }, []);

  const isOnCleanHome =
    consoleMode === 'HOME' &&
    playingGame === 'none' &&
    !gameSummaryOpen &&
    !showSlots &&
    !showDiary &&
    !showTestMenu;

  const handleCheatInput = (btn: CheatButton): 'none' | 'swallow_ok' | 'open_menu' => {
    if (!isOnCleanHome) {
      resetCheatSequence();
      return 'none';
    }
    const now = Date.now();
    if (cheatProgressRef.current > 0 && now - cheatLastAtRef.current > CHEAT_TIMEOUT_MS) {
      cheatProgressRef.current = 0;
    }
    const expected = CHEAT_SEQUENCE[cheatProgressRef.current];
    if (btn === expected) {
      const nextIdx = cheatProgressRef.current + 1;
      cheatLastAtRef.current = now;
      if (nextIdx === CHEAT_SEQUENCE.length - 1 && btn === 'OK') {
        cheatProgressRef.current = nextIdx;
        return 'swallow_ok';
      }
      if (nextIdx === CHEAT_SEQUENCE.length) {
        resetCheatSequence();
        setShowTestMenu(true);
        return 'open_menu';
      }
      cheatProgressRef.current = nextIdx;
      return 'none';
    }
    cheatProgressRef.current = btn === CHEAT_SEQUENCE[0] ? 1 : 0;
    cheatLastAtRef.current = cheatProgressRef.current === 1 ? now : 0;
    return 'none';
  };

  const handleTapPet = () => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (pet.stage === 'EGG') {
      SoundFX.click();
      flashToast(
        pet.eggElapsedSec >= 10
          ? 'Almost out!'
          : `Hatching in ${Math.max(1, Math.ceil(BALANCE.EGG_TOTAL_SECONDS - pet.eggElapsedSec))}s`
      );
      return;
    }
    if (pet.sleeping) {
      flashToast(`${pet.name} is sleeping peacefully.`);
      return;
    }
    SoundFX.pet();
    commitState(patPet(gameState));
    triggerEffect('heart', 1200);
    flashToast(pet.sick ? `Gentle pats for ${pet.name}.` : `Happy pup! +1 coin`);
  };

  const handleClean = () => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (careScene) return;
    if (pet.stage === 'EGG' || pet.poopCount <= 0) {
      const msg = pet.stage === 'EGG' ? 'Room is spotless!' : 'All clean!';
      SoundFX.click();
      flashToast(msg);
      setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: msg });
      return;
    }
    SoundFX.clean();
    setCareScene({ id: `clean_${Date.now()}`, kind: 'clean' });
  };

  const handleMedicine = () => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (careScene) return;
    if (pet.stage === 'EGG' || !pet.sick) {
      const msg = pet.stage === 'EGG' ? 'Egg does not need medicine.' : `${pet.name} feels healthy!`;
      SoundFX.click();
      flashToast(msg);
      setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: msg });
      return;
    }
    const now = Date.now();
    const fast = lastHealthAnimMsRef.current > 0 && now - lastHealthAnimMsRef.current <= 10000;
    lastHealthAnimMsRef.current = now;
    SoundFX.medicine();
    setConsoleMode('HOME');
    setCareScene({ id: `inj_${now}`, kind: 'injection', fast });
  };

  const handleToggleSleep = () => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (careScene) return;
    const res = toggleSleep(gameState);
    if (res.reason) {
      SoundFX.click();
      flashToast(res.reason);
      setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: res.reason });
      return;
    }
    SoundFX.click();
    commitState(res.state);
    flashToast(res.sleeping ? `Lights off · ${pet.name} is resting.` : `Good morning, ${pet.name}!`);
  };

  const handleFeedItem = (itemId: string) => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (careScene) return;
    const item = FOOD_CATALOG.find((f) => f.id === itemId);
    if (!item) return;
    if (pet.stage === 'EGG' || pet.sleeping) {
      const msg = pet.stage === 'EGG' ? 'Wait for your egg to hatch first!' : `${pet.name} is sleeping right now.`;
      SoundFX.error();
      flashToast(msg);
      setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: msg });
      return;
    }
    const ownedCount = gameState.inventory.items[itemId] ?? 0;
    if (!item.free && ownedCount <= 0) {
      const msg = `Out of ${item.name}. Pick one up in the Shop!`;
      SoundFX.error();
      flashToast(msg);
      setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: msg });
      return;
    }
    SoundFX.feed();
    setFeedCategory(null);
    setConsoleMode('HOME');
    setCareScene({
      id: `feed_${Date.now()}`,
      kind: item.category === 'drink' ? 'drink' : 'eat',
      itemId: item.id,
      itemName: item.name,
    });
  };

  const handleToggleTrack = (trackId: MusicTrackId) => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    if (careScene) return;
    if (activeTrack === trackId) {
      SoundFX.stopMusic();
      setActiveTrack(null);
      flashToast('Music paused.');
      return;
    }
    SoundFX.startMusic(trackId, (step) => {
      setMusicBeatSignal((s) => s + 1 + (step % 2));
    });
    setActiveTrack(trackId);
    commitState(rewardMusicMoment(gameState));
    const title = MUSIC_TRACKS.find((t) => t.id === trackId)?.title ?? 'Music';
    flashToast(`Playing ${title}`);
    if (!pet.sleeping && !pet.sick) {
      setCareScene({ id: `music_${Date.now()}`, kind: 'music', trackTitle: title });
    }
  };

  const handleCareSceneComplete = useCallback(
    (scene: CareSceneSpec) => {
      setCareScene(null);
      if (scene.kind === 'eat' || scene.kind === 'drink') {
        setGameState((prev) => {
          const res = feedPet(prev, scene.itemId);
          if (!res.ok) {
            if (res.reason) flashToast(res.reason);
            return prev;
          }
          SaveManager.save(res.state);
          flashToast(
            res.fulfilledWant
              ? `Yum! +${res.restored} hunger · Want bonus!`
              : `Yum! +${res.restored} hunger.`
          );
          return res.state;
        });
      } else if (scene.kind === 'injection') {
        setGameState((prev) => {
          const active = getActivePet(prev);
          const res = giveMedicine(prev);
          if (!res.ok) {
            if (res.reason) flashToast(res.reason);
            return prev;
          }
          SaveManager.save(res.state);
          if (res.cured) {
            triggerEffect('heart', 1200);
            flashToast(`${active.name} is cured! Health restored to 100.`);
          } else {
            flashToast(`Dose given (+25 health). ${res.remaining} left.`);
          }
          return res.state;
        });
      } else if (scene.kind === 'clean') {
        setGameState((prev) => {
          const res = cleanPoop(prev);
          if (!res.ok) return prev;
          SaveManager.save(res.state);
          flashToast(
            res.firstClearBonus
              ? `Spotless! +${BALANCE.FIRST_CLEAN_HAPPINESS_BONUS} mood bonus.`
              : res.remainingPoop > 0
                ? `Swept 1 mess · ${res.remainingPoop} left!`
                : 'Spotless!'
          );
          return res.state;
        });
      }
    },
    [flashToast, triggerEffect]
  );

  const handleFinishMiniGame = useCallback(
    (game: 'boneCatch' | 'fetchJump', score: number, durationSec: number) => {
      SoundFX.hatch();
      const prevBest = gameState.highScores[game];
      const res = completeMiniGame(gameState, game, score);
      commitState(res.state);
      const summary: MiniGameSummary = {
        gameId: game,
        game: game === 'boneCatch' ? 'Bone Catch' : 'Fetch Jump',
        score,
        coins: res.coinsEarned,
        durationSec,
        isNewBest: score > prevBest && score > 0,
      };
      setLastGameResult(summary);
      setGameSummaryOpen(summary);
      setPlayingGame('none');
      setGameDir(0);
      flashToast(`${summary.game}: ${score} pts · +${res.coinsEarned}c`);
    },
    [commitState, flashToast, gameState]
  );

  const activateIcon = (iconId: ConsoleIconId, idx: number) => {
    resetCheatSequence();
    setSelectedIconIdx(idx);

    if (isSitterActive(gameState) && iconId !== 'SITTER') {
      notifySitterLocked();
      return;
    }

    if (careScene) return;

    setPlayingGame('none');
    setGameSummaryOpen(null);
    setGameDir(0);
    setSubIdx(0);
    SoundFX.click();

    if (iconId === 'CLEAN') {
      handleClean();
      setConsoleMode('HOME');
    } else if (iconId === 'SLEEP') {
      handleToggleSleep();
      setConsoleMode('HOME');
    } else if (iconId === 'PLAY') {
      if (pet.stage === 'EGG' || pet.sick || pet.sleeping) {
        const msg =
          pet.stage === 'EGG'
            ? 'Wait for your egg to hatch first!'
            : pet.sick
              ? `${pet.name} needs medicine before playing.`
              : `Wake ${pet.name} up to play!`;
        flashToast(msg);
        setCareScene({ id: `no_${Date.now()}`, kind: 'no', label: msg });
        return;
      }
      setConsoleMode('PLAY');
    } else if (iconId === 'FEED') {
      if (pet.stage === 'EGG' || pet.sleeping) {
        flashToast(pet.stage === 'EGG' ? 'Egg hatches soon!' : `Wake ${pet.name} to feed.`);
        return;
      }
      setFeedCategory(null);
      setSubIdx(0);
      setConsoleMode('FEED');
    } else if (iconId === 'LEARN') {
      setEduGame(null);
      setSubIdx(0);
      setConsoleMode('LEARN');
    } else if (iconId === 'MUSIC') {
      setConsoleMode('MUSIC');
    } else if (iconId === 'SHOP') {
      setShopTab('food');
      setSubIdx(0);
      setConsoleMode('SHOP');
    } else if (iconId === 'HEALTH') {
      setConsoleMode('HEALTH');
    } else if (iconId === 'STATS') {
      setConsoleMode('STATS');
    } else if (iconId === 'SITTER') {
      setConsoleMode('SITTER');
    }
  };

  const handleBuyShop = (kind: ShopTabId, id: string) => {
    if (isSitterActive(gameState)) {
      notifySitterLocked();
      return;
    }
    const res = buyShopItem(gameState, kind, id);
    if (!res.ok) {
      SoundFX.error();
      flashToast(res.reason ?? 'Could not buy item.');
      return;
    }
    SoundFX.coin();
    commitState(res.state);
    flashToast(
      kind === 'food'
        ? 'Added to pouch!'
        : kind === 'theme'
          ? 'Room applied!'
          : kind === 'bed'
            ? 'Bed placed!'
            : 'Decor placed!'
    );
  };

  const handleHireSitter = () => {
    const res = hirePetSitter(gameState);
    if (!res.ok) {
      SoundFX.error();
      flashToast(res.reason ?? 'Unable to hire sitter.');
      return;
    }
    SoundFX.stopMusic();
    setActiveTrack(null);
    SoundFX.coin();
    commitState(res.state);
    setFeedCategory(null);
    setSubIdx(0);
    setSelectedIconIdx(SITTER_ICON_IDX >= 0 ? SITTER_ICON_IDX : 9);
    setConsoleMode('SITTER');
    flashToast('Pet Sitter active for 3h!');
  };

  const handleSendSitterHome = () => {
    if (!isSitterActive(gameState)) return;
    SoundFX.click();
    commitState(sendSitterHome(gameState));
    flashToast('Sitter sent home.');
  };

  // --- 4 PHYSICAL CONSOLE BUTTONS: BACK / LEFT / RIGHT / OK ---
  const onBtnBack = () => {
    handleCheatInput('BACK');
    SoundFX.nav();
    setGameDir(0);
    if (playingGame !== 'none') setPlayingGame('none');
    else if (gameSummaryOpen) {
      setGameSummaryOpen(null);
      setConsoleMode('PLAY');
    } else if (consoleMode === 'LEARN' && eduGame !== null) {
      setEduGame(null);
    } else if (consoleMode === 'FEED' && feedCategory !== null) {
      setFeedCategory(null);
      setSubIdx(feedCategory === 'drink' ? 1 : 0);
    } else if (consoleMode !== 'HOME') {
      setFeedCategory(null);
      setEduGame(null);
      setConsoleMode('HOME');
      setSubIdx(0);
    } else flashToast(`Home · ${pet.name}`);
  };

  const onBtnLeftDown = () => {
    handleCheatInput('LEFT');
    if (playingGame === 'boneCatch') {
      setGameDir(-1);
      return;
    }
    if (consoleMode === 'LEARN' && eduGame !== null) return;
    SoundFX.nav();
    if (consoleMode === 'HOME') {
      setSelectedIconIdx((i) => (i + ALL_CONSOLE_ICONS.length - 1) % ALL_CONSOLE_ICONS.length);
    } else if (consoleMode === 'FEED') {
      if (feedCategory === null) {
        setSubIdx((i) => (i + 1) % 2);
      } else {
        const count = FOOD_CATALOG.filter((f) => f.category === feedCategory).length;
        setSubIdx((i) => (i + count - 1) % count);
      }
    } else if (consoleMode === 'PLAY') {
      setSubIdx((i) => (i + 1) % 2);
    } else if (consoleMode === 'LEARN') {
      setSubIdx((i) => (i + EDU_GAMES.length - 1) % EDU_GAMES.length);
    } else if (consoleMode === 'SHOP') {
      const count = getShopEntries(shopTab).length;
      setSubIdx((i) => (i + count - 1) % count);
    } else if (consoleMode === 'MUSIC') {
      setSubIdx((i) => (i + MUSIC_TRACKS.length - 1) % MUSIC_TRACKS.length);
    }
  };

  const onBtnRightDown = () => {
    handleCheatInput('RIGHT');
    if (playingGame === 'boneCatch') {
      setGameDir(1);
      return;
    }
    if (consoleMode === 'LEARN' && eduGame !== null) return;
    SoundFX.nav();
    if (consoleMode === 'HOME') {
      setSelectedIconIdx((i) => (i + 1) % ALL_CONSOLE_ICONS.length);
    } else if (consoleMode === 'FEED') {
      if (feedCategory === null) {
        setSubIdx((i) => (i + 1) % 2);
      } else {
        const count = FOOD_CATALOG.filter((f) => f.category === feedCategory).length;
        setSubIdx((i) => (i + 1) % count);
      }
    } else if (consoleMode === 'PLAY') {
      setSubIdx((i) => (i + 1) % 2);
    } else if (consoleMode === 'LEARN') {
      setSubIdx((i) => (i + 1) % EDU_GAMES.length);
    } else if (consoleMode === 'SHOP') {
      const count = getShopEntries(shopTab).length;
      setSubIdx((i) => (i + 1) % count);
    } else if (consoleMode === 'MUSIC') {
      setSubIdx((i) => (i + 1) % MUSIC_TRACKS.length);
    }
  };

  const onBtnOk = () => {
    const cheatAction = handleCheatInput('OK');
    if (cheatAction === 'swallow_ok' || cheatAction === 'open_menu') {
      return;
    }

    if (consoleMode === 'LEARN') {
      if (eduGame !== null) return;
      if (isSitterActive(gameState)) {
        notifySitterLocked();
        return;
      }
      SoundFX.click();
      setEduGame(EDU_GAMES[subIdx % EDU_GAMES.length].id);
      return;
    }

    if (playingGame === 'fetchJump') {
      if (isSitterActive(gameState)) {
        notifySitterLocked();
        return;
      }
      SoundFX.jump();
      setJumpSignal((s) => s + 1);
      return;
    }
    if (playingGame === 'boneCatch') return;

    if (gameSummaryOpen) {
      if (isSitterActive(gameState)) {
        notifySitterLocked();
        return;
      }
      SoundFX.click();
      const replay = gameSummaryOpen.gameId;
      setGameSummaryOpen(null);
      setPlayingGame(replay);
      return;
    }

    if (consoleMode === 'HOME') {
      const target = ALL_CONSOLE_ICONS[selectedIconIdx];
      activateIcon(target.id, selectedIconIdx);
    } else if (consoleMode === 'SITTER') {
      if (isSitterActive(gameState)) handleSendSitterHome();
      else handleHireSitter();
    } else if (isSitterActive(gameState)) {
      notifySitterLocked();
    } else if (consoleMode === 'FEED') {
      if (feedCategory === null) {
        SoundFX.click();
        setFeedCategory(subIdx % 2 === 0 ? 'snack' : 'drink');
        setSubIdx(0);
      } else {
        const catItems = FOOD_CATALOG.filter((f) => f.category === feedCategory);
        const picked = catItems[subIdx % Math.max(1, catItems.length)];
        if (picked) handleFeedItem(picked.id);
      }
    } else if (consoleMode === 'SHOP') {
      const entries = getShopEntries(shopTab);
      const picked = entries[subIdx % Math.max(1, entries.length)];
      if (picked) handleBuyShop(shopTab, picked.id);
    } else if (consoleMode === 'PLAY') {
      SoundFX.click();
      setLastGameResult(null);
      setPlayingGame(subIdx % 2 === 0 ? 'boneCatch' : 'fetchJump');
    } else if (consoleMode === 'MUSIC') {
      handleToggleTrack(MUSIC_TRACKS[subIdx % MUSIC_TRACKS.length].id);
    } else if (consoleMode === 'HEALTH') {
      handleMedicine();
    } else if (consoleMode === 'STATS') {
      SoundFX.click();
      setConsoleMode('HOME');
    }
  };

  // Keyboard shortcuts for desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showTestMenu) return;
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' || e.key === 'Backspace' || consoleMode === 'HOME')) {
        return;
      }
      if (e.key === 'ArrowLeft') onBtnLeftDown();
      else if (e.key === 'ArrowRight') onBtnRightDown();
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onBtnOk();
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        onBtnBack();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') setGameDir(0);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  const renderIconButton = (
    item: (typeof ALL_CONSOLE_ICONS)[number],
    globalIndex: number
  ) => {
    const isSelected = selectedIconIdx === globalIndex;
    const isSleepActive = item.id === 'SLEEP' && pet.sleeping;
    const Icon = isSleepActive ? Sun : item.icon;
    const showAlertDot =
      (item.id === 'HEALTH' && pet.sick) ||
      (item.id === 'CLEAN' && pet.poopCount > 0) ||
      (item.id === 'MUSIC' && activeTrack !== null) ||
      (item.id === 'SITTER' && sitterOn);

    return (
      <button
        key={item.id}
        onClick={() => activateIcon(item.id, globalIndex)}
        className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all duration-150 cursor-pointer ${
          isSelected
            ? 'opacity-100 scale-105 bg-white/10'
            : 'opacity-30 grayscale hover:opacity-65'
        }`}
        aria-label={item.label}
        aria-pressed={isSelected}
      >
        <Icon
          className="w-[18px] h-[18px]"
          style={{ color: isSelected ? item.activeColor : '#c7c1b8' }}
        />
        <span
          className="text-[9.5px] font-semibold mt-0.5 leading-none"
          style={{ color: isSelected ? '#faf6ee' : '#b3aba0' }}
        >
          {isSleepActive ? 'Wake' : item.label}
        </span>
        {showAlertDot && (
          <span
            className="absolute top-1 right-1.5 w-2 h-2 rounded-full"
            style={{ backgroundColor: item.activeColor }}
          />
        )}
      </button>
    );
  };

  const hasClaimableGoal = gameState.dailyGoals.some((g) => g.progress >= g.target && !g.claimed);

  const handleToggleSound = () => {
    const nextEnabled = !gameState.settings.soundEnabled;
    SoundFX.enabled = nextEnabled;
    if (!nextEnabled) {
      SoundFX.stopMusic();
      setActiveTrack(null);
    } else {
      SoundFX.click();
    }
    commitState(updateSettings(gameState, { soundEnabled: nextEnabled }));
    flashToast(nextEnabled ? 'Sound on' : 'Sound muted');
  };

  return (
    <div className="min-h-screen bg-[#ece6da] text-[#2c2520] flex flex-col">
      {/* Minimal top header */}
      <header className="w-full max-w-[460px] mx-auto px-4 h-16 flex items-center justify-between gap-2">
        <span className="font-display text-xl font-bold tracking-tight text-[#2c2520]">
          PocketPal
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleSound}
            className="w-9 h-9 rounded-xl bg-[#e3dbcb] hover:bg-[#d8cebb] text-[#2c2520] flex items-center justify-center cursor-pointer"
            aria-label={gameState.settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {gameState.settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#7c7064]" />
            )}
          </button>

          <button
            onClick={() => {
              resetCheatSequence();
              SoundFX.click();
              setShowDiary(true);
            }}
            className="relative w-9 h-9 rounded-xl bg-[#e3dbcb] hover:bg-[#d8cebb] text-[#2c2520] flex items-center justify-center cursor-pointer"
            aria-label="Goals, Album and Journal"
          >
            <BookOpen className="w-4 h-4" />
            {hasClaimableGoal && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#d96c45]" />
            )}
          </button>

          <button
            onClick={() => {
              resetCheatSequence();
              setShowSlots(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#2c2520] hover:bg-[#3f3630] text-[#faf6ee] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Pets ({gameState.pets.length}/3)
          </button>
        </div>
      </header>

      {/* Pure Centered Handheld Console — NO menu below */}
      <main className="flex-1 flex flex-col items-center justify-center px-3 pb-8 pt-1">
        {offlineBanner && (
          <div className="w-full max-w-[420px] mb-3 px-4 py-2.5 rounded-2xl bg-[#f7f2e7] border border-[#d6c9b4] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#4f463f]">
              <strong className="text-[#2c2520]">Welcome back!</strong> Away {offlineBanner.elapsedHours.toFixed(1)}h
              {offlineBanner.sitterPaused
                ? ' · Sitter kept needs steady.'
                : ` · Hunger -${offlineBanner.hungerLost}`}
            </span>
            <button
              onClick={() => setOfflineBanner(null)}
              className="font-semibold text-[#b4502d] cursor-pointer shrink-0"
            >
              OK
            </button>
          </div>
        )}

        <div className="w-full max-w-[420px] handheld-shell rounded-[40px] p-4 sm:p-5 border border-[#d8cebd]">
          {/* Console header strip */}
          <div className="flex items-center justify-between mb-2.5 px-1.5">
            <div className="flex items-baseline gap-2">
              <span className="font-display font-bold text-base text-[#2c2520]">{pet.name}</span>
              <span className="text-xs text-[#6c6157]">{species.stageNames[pet.stage]}</span>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#8c5a18]">
              {gameState.coins} coins
            </span>
          </div>

          {/* Dark Bezel + 10 Integrated Icons + Main Unified LCD Screen */}
          <div className="handheld-bezel rounded-[26px] p-2.5">
            <div className="grid grid-cols-5 gap-1 mb-2">
              {TOP_ICONS.map((ic, idx) => renderIconButton(ic, idx))}
            </div>

            <div
              className="relative w-full aspect-[360/300] overflow-hidden rounded-[16px] border-2 border-[#231e1b] bg-[#dbe6c9] shadow-inner select-none"
              onPointerDown={resetCheatSequence}
            >
              {careScene ? (
                <LcdCareScene scene={careScene} onComplete={handleCareSceneComplete} />
              ) : playingGame === 'boneCatch' ? (
                <LcdBoneCatch
                  pet={pet}
                  inputDir={gameDir}
                  best={gameState.highScores.boneCatch}
                  onFinish={(score, dur) => handleFinishMiniGame('boneCatch', score, dur)}
                />
              ) : playingGame === 'fetchJump' ? (
                <LcdFetchJump
                  pet={pet}
                  jumpSignal={jumpSignal}
                  best={gameState.highScores.fetchJump}
                  onFinish={(score, dur) => handleFinishMiniGame('fetchJump', score, dur)}
                />
              ) : gameSummaryOpen ? (
                <LcdGameResult
                  result={gameSummaryOpen}
                  onPlayAgain={() => {
                    if (isSitterActive(gameState)) {
                      notifySitterLocked();
                      return;
                    }
                    SoundFX.click();
                    const replay = gameSummaryOpen.gameId;
                    setGameSummaryOpen(null);
                    setPlayingGame(replay);
                  }}
                  onDone={() => {
                    SoundFX.nav();
                    setGameSummaryOpen(null);
                    setConsoleMode('PLAY');
                  }}
                />
              ) : (
                <>
                  <LcdViewport
                    gameState={gameState}
                    pet={pet}
                    themeId={gameState.activeTheme}
                    activeEffect={activeEffect}
                    isMusicPlaying={activeTrack !== null}
                    musicBeatSignal={musicBeatSignal}
                    sitterLocked={sitterOn}
                    onTapPet={handleTapPet}
                    onTapPoop={handleClean}
                    onScreenTap={resetCheatSequence}
                    onSitterBlocked={notifySitterLocked}
                    onBallPlay={() => {
                      setGameState((prev) => {
                        if (isSitterActive(prev)) return prev;
                        SoundFX.jump();
                        const next = patPet(prev);
                        SaveManager.save(next);
                        return next;
                      });
                    }}
                    greetSignal={greetSignal}
                  />

                  {consoleMode === 'FEED' && (
                    <LcdFeedPanel
                      gameState={gameState}
                      pet={pet}
                      category={feedCategory}
                      items={FOOD_CATALOG}
                      selectedIdx={subIdx}
                      onChooseCategory={(cat) => {
                        if (isSitterActive(gameState)) {
                          notifySitterLocked();
                          return;
                        }
                        SoundFX.click();
                        setFeedCategory(cat);
                        setSubIdx(0);
                      }}
                      onSelect={setSubIdx}
                      onServe={handleFeedItem}
                    />
                  )}

                  {consoleMode === 'PLAY' && (
                    <LcdPlayPicker
                      selectedIdx={subIdx}
                      highScores={gameState.highScores}
                      lastResult={lastGameResult}
                      onLaunch={(g) => {
                        if (isSitterActive(gameState)) {
                          notifySitterLocked();
                          return;
                        }
                        SoundFX.click();
                        setLastGameResult(null);
                        setPlayingGame(g);
                      }}
                    />
                  )}

                  {consoleMode === 'LEARN' && (
                    <EducationHub
                      selectedIdx={subIdx}
                      activeGame={eduGame}
                      onSelectIdx={setSubIdx}
                      onOpenGame={(id) => {
                        if (isSitterActive(gameState)) {
                          notifySitterLocked();
                          return;
                        }
                        SoundFX.click();
                        setEduGame(id);
                      }}
                      onCloseGame={() => {
                        SoundFX.nav();
                        setEduGame(null);
                      }}
                      onRewardCoins={(coins, message) => {
                        if (isSitterActive(gameState)) return;
                        setGameState((prev) => {
                          const next = { ...prev, coins: prev.coins + coins };
                          SaveManager.save(next);
                          return next;
                        });
                        flashToast(`${message} +${coins} coins`);
                      }}
                    />
                  )}

                  {consoleMode === 'MUSIC' && (
                    <LcdMusicOverlay
                      selectedIdx={subIdx}
                      activeTrack={activeTrack}
                      onToggleTrack={handleToggleTrack}
                    />
                  )}

                  {consoleMode === 'SHOP' && (
                    <LcdShopPanel
                      gameState={gameState}
                      shopTab={shopTab}
                      selectedIdx={subIdx}
                      onChangeTab={(nextTab) => {
                        SoundFX.click();
                        setShopTab(nextTab);
                        setSubIdx(0);
                      }}
                      onSelect={setSubIdx}
                      onBuy={handleBuyShop}
                    />
                  )}

                  {consoleMode === 'SITTER' && (
                    <LcdSitterPanel
                      gameState={gameState}
                      pet={pet}
                      onHire={handleHireSitter}
                      onSendHome={handleSendSitterHome}
                    />
                  )}

                  {consoleMode === 'HEALTH' && (
                    <LcdHealthPanel
                      pet={pet}
                      onGiveMedicine={handleMedicine}
                    />
                  )}

                  {consoleMode === 'STATS' && <LcdStatsPanel pet={pet} />}
                </>
              )}
              <div className="lcd-scanlines absolute inset-0" />
              <div className="lcd-glass-glare absolute inset-0" />
            </div>

            <div className="grid grid-cols-5 gap-1 mt-2">
              {BOTTOM_ICONS.map((ic, idx) => renderIconButton(ic, idx + 5))}
            </div>

            <div className="mt-1.5 px-1.5 flex items-center justify-between text-[11px] text-[#c7beb2] tabular-nums">
              <span className="truncate pr-2">
                {toast
                  ? toast
                  : pet.sick
                    ? `Sick · ${pet.sickDosesRemaining} dose${pet.sickDosesRemaining === 1 ? '' : 's'}`
                    : pet.sleeping
                      ? 'Sleeping'
                      : sitterOn
                        ? 'Sitter active'
                        : ALL_CONSOLE_ICONS[selectedIconIdx].label}
              </span>
              <span className="shrink-0">
                H {Math.round(pet.hunger)} · E {Math.round(pet.energy)}
              </span>
            </div>
          </div>

          {/* 4 TACTILE PHYSICAL BUTTONS: BACK · LEFT · RIGHT · OK */}
          <div className="mt-5 grid grid-cols-4 gap-2.5 px-1">
            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={onBtnBack}
                className="w-full h-12 rounded-2xl tactile-btn tactile-btn-neutral text-[#faf6ee] flex items-center justify-center cursor-pointer"
                aria-label="Back button"
              >
                <CornerUpLeft className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-semibold text-[#6c6157]">Back</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                onPointerDown={onBtnLeftDown}
                onPointerUp={() => setGameDir(0)}
                onPointerLeave={() => setGameDir(0)}
                className="w-full h-12 rounded-2xl tactile-btn tactile-btn-neutral text-[#faf6ee] flex items-center justify-center cursor-pointer select-none"
                aria-label="Left button"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-semibold text-[#6c6157]">Left</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                onPointerDown={onBtnRightDown}
                onPointerUp={() => setGameDir(0)}
                onPointerLeave={() => setGameDir(0)}
                className="w-full h-12 rounded-2xl tactile-btn tactile-btn-neutral text-[#faf6ee] flex items-center justify-center cursor-pointer select-none"
                aria-label="Right button"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-semibold text-[#6c6157]">Right</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={onBtnOk}
                className="w-full h-12 rounded-2xl tactile-btn tactile-btn-primary text-white font-display font-bold text-sm tracking-wide cursor-pointer"
                aria-label="OK button"
              >
                OK
              </button>
              <span className="text-[10px] font-semibold text-[#6c6157]">
                {playingGame === 'fetchJump' ? 'Jump' : 'Select'}
              </span>
            </div>
          </div>
        </div>
      </main>

      {showDiary && (
        <div className="fixed inset-0 z-50 bg-[#2c2520]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#faf6ee] rounded-3xl border border-[#d6c9b4] shadow-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto warm-scroll">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d3]">
                {(
                  [
                    { id: 'goals', label: 'Goals' },
                    { id: 'album', label: 'Album' },
                    { id: 'journal', label: 'Journal' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      SoundFX.click();
                      setDiaryTab(t.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      diaryTab === t.id ? 'bg-[#faf6ee] text-[#2c2520] shadow-xs' : 'text-[#6c6157]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowDiary(false)}
                className="w-9 h-9 rounded-full bg-[#ebe3d3] hover:bg-[#dfd4be] flex items-center justify-center text-[#2c2520] cursor-pointer"
                aria-label="Close diary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {diaryTab === 'goals' && (
              <GoalsView
                gameState={gameState}
                onClaim={(goalId) => {
                  if (isSitterActive(gameState)) {
                    setShowDiary(false);
                    notifySitterLocked();
                    return;
                  }
                  const res = claimGoal(gameState, goalId);
                  if (res.ok) {
                    SoundFX.coin();
                    commitState(res.state);
                    flashToast(`Claimed +${res.reward} coins!`);
                  }
                }}
              />
            )}
            {diaryTab === 'album' && <AlbumView gameState={gameState} />}
            {diaryTab === 'journal' && <JournalView gameState={gameState} />}
          </div>
        </div>
      )}

      {showSlots && (
        <PetSlotsModal
          gameState={gameState}
          onSelectSlot={(slotIndex) => {
            if (isSitterActive(gameState)) {
              setShowSlots(false);
              notifySitterLocked();
              return;
            }
            SoundFX.click();
            commitState({ ...gameState, activeSlot: slotIndex });
            setGreetSignal((s) => s + 1);
            setConsoleMode('HOME');
          }}
          onAdopt={(slotIndex, name, spId: SpeciesId) => {
            if (isSitterActive(gameState)) {
              setShowSlots(false);
              notifySitterLocked();
              return;
            }
            const res = adoptPetInSlot(gameState, slotIndex, name, spId);
            if (!res.ok) {
              SoundFX.error();
              flashToast(res.reason ?? 'Could not adopt.');
              return;
            }
            SoundFX.hatch();
            commitState(res.state);
            setConsoleMode('HOME');
            flashToast(`Adopted ${name}!`);
          }}
          onClose={() => setShowSlots(false)}
        />
      )}

      {showTestMenu && (
        <HiddenTestMenu
          gameState={gameState}
          onClose={() => setShowTestMenu(false)}
          onAddCoins={(delta) => commitState(setCoins(gameState, gameState.coins + delta))}
          onSetCoinsZero={() => commitState(setCoins(gameState, 0))}
          onSetStat={(stat, value) => commitState(setActivePetStat(gameState, stat, value))}
          onMakeSick={(doses) => commitState(triggerTestSickness(gameState, doses))}
          onCure={() => commitState(curePetInstantly(gameState))}
          onSpawnPoop={() => commitState(triggerTestPoop(gameState))}
          onClearPoop={() => commitState(clearTestPoop(gameState))}
          onHatchNow={() => commitState(hatchActiveEggNow(gameState))}
          onSetStage={(stage) => commitState(setActivePetStage(gameState, stage))}
          onSimulateHours={(hours) => commitState(fastForwardHours(gameState, hours))}
          onEndSitter={() => commitState(sendSitterHome(gameState))}
          onResetSitterHires={() => commitState(resetSitterHireCount(gameState))}
          onResetSave={() => {
            SoundFX.stopMusic();
            setActiveTrack(null);
            const fresh = SaveManager.reset();
            lastTickMsRef.current = Date.now();
            setGameState(fresh);
            setPlayingGame('none');
            setGameSummaryOpen(null);
            setFeedCategory(null);
            setSubIdx(0);
            setSelectedIconIdx(0);
            setConsoleMode('HOME');
            setShowTestMenu(false);
            setGreetSignal((s) => s + 1);
          }}
        />
      )}
    </div>
  );
}
