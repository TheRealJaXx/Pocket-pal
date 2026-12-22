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
  completeMiniGame,
  feedPet,
  getActivePet,
  giveMedicine,
  hirePetSitter,
  isSitterActive,
  patPet,
  practiceTrick,
  rewardMusicMoment,
  toggleSleep,
  updateSettings,
} from './core/PetSimulation';
import { SaveManager } from './core/SaveManager';
import { MUSIC_TRACKS, SoundFX } from './core/SoundFX';
import { SpeciesRegistry } from './core/SpeciesRegistry';
import type {
  ActiveOverlayEffect,
  BehaviorSnapshot,
  ConsoleIconId,
  ConsoleMode,
  FoodCategory,
  GameState,
  MusicTrackId,
  OfflineSummary,
  SpeciesId,
  TrickId,
} from './core/types';
import {
  LcdBoneCatch,
  LcdFeedPanel,
  LcdFetchJump,
  LcdGameResult,
  LcdHealthPanel,
  LcdLearnOverlay,
  LcdMusicOverlay,
  LcdPlayPicker,
  LcdShopPanel,
  LcdSitterPanel,
  LcdStatsPanel,
  TRICKS,
  getShopEntries,
  type MiniGameSummary,
  type ShopTabId,
} from './components/ConsoleOverlays';
import { LcdViewport } from './components/LcdViewport';
import { GoalsView } from './components/GoalsView';
import { AlbumView, JournalView } from './components/JournalAlbumView';
import { PetSlotsModal } from './components/StatsAndFeed';

// 10 console icons arranged Top (5) & Bottom (5) directly on the console screen
const TOP_ICONS: Array<{ id: ConsoleIconId; label: string; icon: typeof Utensils; activeColor: string }> = [
  { id: 'FEED', label: 'Feed', icon: Utensils, activeColor: '#e87f55' },
  { id: 'PLAY', label: 'Play', icon: Gamepad2, activeColor: '#76b86f' },
  { id: 'LEARN', label: 'Learn', icon: GraduationCap, activeColor: '#69a7bd' },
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

  const [activeTrick, setActiveTrick] = useState<{ id: TrickId; startedAt: number; durationMs: number } | null>(null);
  const [activeTrack, setActiveTrack] = useState<MusicTrackId | null>(null);
  const [musicBeatSignal, setMusicBeatSignal] = useState(0);

  const [showSlots, setShowSlots] = useState(false);
  const [showDiary, setShowDiary] = useState(false);
  const [diaryTab, setDiaryTab] = useState<'goals' | 'album' | 'journal'>('goals');
  const [toast, setToast] = useState<string | null>(null);
  const [activeEffect, setActiveEffect] = useState<ActiveOverlayEffect | null>(null);
  const [behaviorSnap, setBehaviorSnap] = useState<BehaviorSnapshot | null>(null);
  const [greetSignal, setGreetSignal] = useState(0);
  const [offlineBanner, setOfflineBanner] = useState<OfflineSummary | null>(initialLoadRef.current.summary);
  const toastTimerRef = useRef<number | null>(null);

  const pet = getActivePet(gameState);
  const species = SpeciesRegistry.get(pet.speciesId);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const triggerEffect = useCallback(
    (type: ActiveOverlayEffect['type'], durationMs = 1100, label?: string) => {
      setActiveEffect({
        id: `eff_${Date.now()}_${Math.random()}`,
        type,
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

  // 1-second simulation tick (egg hatching + real-time care decay)
  useEffect(() => {
    const id = window.setInterval(() => {
      setGameState((prev) => {
        const res = advanceSimulation(prev, 1, Date.now(), false);
        if (res.hatchedPetIds.length > 0) {
          SoundFX.hatch();
          triggerEffect('hatch_burst', 1700);
          flashToast('Your egg hatched into a Baby Pup!');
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

  const handleTapPet = () => {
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
    triggerEffect('heart', 900);
    flashToast(pet.sick ? `Gentle pats for ${pet.name}.` : `Happy pup! +1 coin`);
  };

  const handleClean = () => {
    const res = cleanPoop(gameState);
    if (!res.ok) {
      SoundFX.click();
      flashToast(pet.stage === 'EGG' ? 'Room is spotless!' : 'All clean!');
      return;
    }
    SoundFX.clean();
    commitState(res.state);
    triggerEffect('mop', 1350);
    flashToast(
      res.firstClearBonus
        ? `Spotless! +${BALANCE.FIRST_CLEAN_HAPPINESS_BONUS} mood bonus.`
        : `Swept ${res.cleanedCount} mess${res.cleanedCount > 1 ? 'es' : ''}!`
    );
  };

  const handleMedicine = () => {
    const res = giveMedicine(gameState);
    if (!res.ok) {
      SoundFX.click();
      flashToast(res.reason ?? 'No medicine needed.');
      return;
    }
    SoundFX.medicine();
    commitState(res.state);
    triggerEffect('syringe', 1200);
    flashToast(
      res.cured
        ? `${pet.name} is cured! +25 health, +10 energy.`
        : `Dose given (+25 health). ${res.remaining} left.`
    );
  };

  const handleToggleSleep = () => {
    const res = toggleSleep(gameState);
    if (res.reason) {
      SoundFX.click();
      flashToast(res.reason);
      return;
    }
    SoundFX.click();
    commitState(res.state);
    flashToast(res.sleeping ? `Lights off · ${pet.name} is resting.` : `Good morning, ${pet.name}!`);
  };

  const handleFeedItem = (itemId: string) => {
    const res = feedPet(gameState, itemId);
    if (!res.ok) {
      SoundFX.error();
      flashToast(res.reason ?? 'Could not serve.');
      return;
    }
    SoundFX.feed();
    commitState(res.state);
    const servedName = FOOD_CATALOG.find((f) => f.id === itemId)?.name ?? 'Yum!';
    triggerEffect('food', 1050, servedName);
    flashToast(
      res.fulfilledWant
        ? `Yum! +${res.restored} hunger · Want bonus!`
        : `Yum! +${res.restored} hunger.`
    );
    setFeedCategory(null);
    setConsoleMode('HOME');
  };

  const handleTrainTrick = (trickId: TrickId) => {
    const res = practiceTrick(gameState, trickId);
    if (!res.ok) {
      SoundFX.error();
      flashToast(res.reason ?? 'Cannot practice right now.');
      return;
    }
    SoundFX.learn();
    commitState(res.state);
    setActiveTrick({ id: trickId, startedAt: Date.now(), durationMs: 1850 });
    triggerEffect('heart', 950);
    flashToast(
      res.newlyLearned
        ? `Mastered ${trickId}! +${res.coinsEarned} coins`
        : `Great ${trickId}! +${res.coinsEarned} coins`
    );
  };

  const handleToggleTrack = (trackId: MusicTrackId) => {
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
  };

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
    setSelectedIconIdx(idx);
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
        flashToast(
          pet.stage === 'EGG'
            ? 'Wait for your egg to hatch first!'
            : pet.sick
              ? `${pet.name} needs medicine before playing.`
              : `Wake ${pet.name} up to play!`
        );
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
      if (pet.stage === 'EGG' || pet.sick || pet.sleeping) {
        flashToast(pet.sick ? 'Heal first to learn tricks!' : 'Cannot train right now.');
        return;
      }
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
    SoundFX.coin();
    commitState(res.state);
    flashToast('Pet Sitter active for 3h!');
  };

  // --- 4 PHYSICAL CONSOLE BUTTONS: BACK / LEFT / RIGHT / OK ---
  const onBtnBack = () => {
    SoundFX.nav();
    setGameDir(0);
    if (playingGame !== 'none') setPlayingGame('none');
    else if (gameSummaryOpen) {
      setGameSummaryOpen(null);
      setConsoleMode('PLAY');
    } else if (consoleMode === 'FEED' && feedCategory !== null) {
      setFeedCategory(null);
      setSubIdx(feedCategory === 'drink' ? 1 : 0);
    } else if (consoleMode !== 'HOME') {
      setFeedCategory(null);
      setConsoleMode('HOME');
      setSubIdx(0);
    } else flashToast(`Home · ${pet.name}`);
  };

  const onBtnLeftDown = () => {
    if (playingGame === 'boneCatch') {
      setGameDir(-1);
      return;
    }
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
    } else if (consoleMode === 'PLAY' || consoleMode === 'HEALTH') {
      setSubIdx((i) => (i + 1) % 2);
    } else if (consoleMode === 'SHOP') {
      const count = getShopEntries(shopTab).length;
      setSubIdx((i) => (i + count - 1) % count);
    } else if (consoleMode === 'LEARN') {
      setSubIdx((i) => (i + TRICKS.length - 1) % TRICKS.length);
    } else if (consoleMode === 'MUSIC') {
      setSubIdx((i) => (i + MUSIC_TRACKS.length - 1) % MUSIC_TRACKS.length);
    }
  };

  const onBtnRightDown = () => {
    if (playingGame === 'boneCatch') {
      setGameDir(1);
      return;
    }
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
    } else if (consoleMode === 'PLAY' || consoleMode === 'HEALTH') {
      setSubIdx((i) => (i + 1) % 2);
    } else if (consoleMode === 'SHOP') {
      const count = getShopEntries(shopTab).length;
      setSubIdx((i) => (i + 1) % count);
    } else if (consoleMode === 'LEARN') {
      setSubIdx((i) => (i + 1) % TRICKS.length);
    } else if (consoleMode === 'MUSIC') {
      setSubIdx((i) => (i + 1) % MUSIC_TRACKS.length);
    }
  };

  const onBtnOk = () => {
    if (playingGame === 'fetchJump') {
      SoundFX.jump();
      setJumpSignal((s) => s + 1);
      return;
    }
    if (playingGame === 'boneCatch') return;

    if (gameSummaryOpen) {
      SoundFX.click();
      const replay = gameSummaryOpen.gameId;
      setGameSummaryOpen(null);
      setPlayingGame(replay);
      return;
    }

    if (consoleMode === 'HOME') {
      const target = ALL_CONSOLE_ICONS[selectedIconIdx];
      activateIcon(target.id, selectedIconIdx);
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
    } else if (consoleMode === 'SITTER') {
      handleHireSitter();
    } else if (consoleMode === 'PLAY') {
      SoundFX.click();
      setLastGameResult(null);
      setPlayingGame(subIdx % 2 === 0 ? 'boneCatch' : 'fetchJump');
    } else if (consoleMode === 'LEARN') {
      handleTrainTrick(TRICKS[subIdx % TRICKS.length].id);
    } else if (consoleMode === 'MUSIC') {
      handleToggleTrack(MUSIC_TRACKS[subIdx % MUSIC_TRACKS.length].id);
    } else if (consoleMode === 'HEALTH') {
      if (subIdx % 2 === 0) handleMedicine();
      else handleHireSitter();
    } else if (consoleMode === 'STATS') {
      SoundFX.click();
      setConsoleMode('HOME');
    }
  };

  // Keyboard shortcuts for desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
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

  const sitterOn = isSitterActive(gameState);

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
            onClick={() => setShowSlots(true)}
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
                ? ' · Sitter paused decay.'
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

            <div className="relative w-full aspect-[360/300] overflow-hidden rounded-[16px] border-2 border-[#231e1b] bg-[#dbe6c9] shadow-inner select-none">
              {playingGame === 'boneCatch' ? (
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
                    activeTrick={activeTrick}
                    isMusicPlaying={activeTrack !== null}
                    musicBeatSignal={musicBeatSignal}
                    onTapPet={handleTapPet}
                    onTapPoop={handleClean}
                    onBallPlay={() => {
                      SoundFX.jump();
                      setGameState((prev) => {
                        const next = patPet(prev);
                        SaveManager.save(next);
                        return next;
                      });
                    }}
                    onDebugState={setBehaviorSnap}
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
                        SoundFX.click();
                        setLastGameResult(null);
                        setPlayingGame(g);
                      }}
                    />
                  )}

                  {consoleMode === 'LEARN' && (
                    <LcdLearnOverlay
                      pet={pet}
                      selectedIdx={subIdx}
                      onTrain={handleTrainTrick}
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
                    />
                  )}

                  {consoleMode === 'HEALTH' && (
                    <LcdHealthPanel
                      gameState={gameState}
                      pet={pet}
                      selectedIdx={subIdx}
                      onGiveMedicine={handleMedicine}
                      onHireSitter={handleHireSitter}
                    />
                  )}

                  {consoleMode === 'STATS' && (
                    <LcdStatsPanel pet={pet} snapshot={behaviorSnap} />
                  )}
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
            SoundFX.click();
            commitState({ ...gameState, activeSlot: slotIndex });
            setGreetSignal((s) => s + 1);
            setConsoleMode('HOME');
          }}
          onAdopt={(slotIndex, name, spId: SpeciesId) => {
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
    </div>
  );
}
