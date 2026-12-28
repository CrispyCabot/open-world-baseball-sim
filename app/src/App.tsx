import { ConsentSettingsButton, useScreenViews } from '@chrisbridewell/analytics';
import '@chrisbridewell/analytics/styles.css';
import { SignInScreen, type AuthSession } from '@chrisbridewell/auth';
import '@chrisbridewell/agent-connect/styles.css';
import '@chrisbridewell/auth/styles.css';
import { DEFAULT_CONTROLS, DEFAULT_GAME_MODE, GAME_MODES, formatMoney, gameModeRules, type Appearance, type CarLook, type Controls, type GameMode, type PlayerStats, type Stat } from '@owbs/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { useAccount } from './account/AccountContext.js';
import { analyticsBuiltIn, ConsentPrompt, SCREENS } from './analytics.js';
import { AUTOSAVE_MS } from './account/autosave.js';
import { lastProfile, rememberProfile } from './account/lastProfile.js';
import { deleteAccount as requestAccountDeletion } from './api/deleteAccount.js';
import { useProfiles } from './account/useProfiles.js';
import type { BallparkHud } from './game/ballpark/BallparkHud.js';
import type { ConcessionAction } from './game/ballpark/concessions/ConcessionAction.js';
import type { ConcessionView } from './game/ballpark/concessions/ConcessionView.js';
import type { ManagementAction } from './game/ballpark/management/ManagementAction.js';
import type { ManagementView } from './game/ballpark/management/ManagementView.js';
import { PitchingBoard } from './ui/PitchingBoard.js';
import { GameScoreboard } from './ui/GameScoreboard.js';
import { audio } from './game/audio/audio.js';
import { Game } from './game/Game.js';
import type { GameStatus } from './game/GameStatus.js';
import type { TrainingHud } from './game/training/TrainingHud.js';
import { loadModels } from './game/models/models.js';
import type { Session } from './Session.js';
import { TouchControls } from './TouchControls.js';
import { WantedStars } from './ui/WantedStars.js';
import { pressHandlers } from './ui/pressHandlers.js';
import { installButtonSounds } from './ui/buttonSounds.js';
import { deniedNote } from './ui/deniedNote.js';
import { ControlsPanel } from './ui/ControlsPanel.js';
import { GameClockChip } from './ui/GameClockChip.js';
import { HomeBackdrop } from './ui/HomeBackdrop.js';
import { keyLabel } from './ui/keyLabel.js';
import { ManagementPanel } from './ui/ManagementPanel.js';
import { ConcessionPanel } from './ui/ConcessionPanel.js';
import { BarberPanel } from './ui/BarberPanel.js';
import { CarPanel } from './ui/CarPanel.js';
import { SaleFeed } from './ui/SaleFeed.js';
import { StorePanel } from './ui/StorePanel.js';
import type { StoreAction } from './game/stores/StoreAction.js';
import type { StoreView } from './game/stores/StoreView.js';
import { ProfilesPanel } from './ui/ProfilesPanel.js';
import { SandboxPanel } from './ui/SandboxPanel.js';
import { SoundPanel } from './ui/SoundPanel.js';
import { StatsPanel } from './ui/StatsPanel.js';
import { SwingSnapshotPanel } from './ui/SwingSnapshotPanel.js';
import { TrainingPanel } from './ui/TrainingPanel.js';
import { WikiPanel } from './ui/WikiPanel.js';
import { SchedulePanel } from './ui/SchedulePanel.js';
import { ScoutPanel } from './ui/ScoutPanel.js';
import type { GamePosition } from './game/practiceGame/GamePosition.js';
import type { ScoutOfferView } from './game/schedule/ScoutOfferView.js';
import { WorldMapScreen } from './ui/WorldMapScreen.js';
import { ordinal } from './game/races/ordinal.js';

type Mode = 'home' | 'playing' | 'paused' | 'managing' | 'store' | 'map' | 'concession' | 'scout';
type Tab = 'game' | 'profiles' | 'controls' | 'stats' | 'schedule' | 'sandbox' | 'sound' | 'wiki';

const TAB_NAMES: Record<Tab, string> = { game: 'Paused', profiles: 'Profiles', controls: 'Controls', stats: 'Stats', schedule: 'Schedule', sandbox: 'Sandbox', sound: 'Sound', wiki: 'Wiki' };

const touchDevice = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
if (typeof window !== 'undefined') installButtonSounds(window);
const ESCAPE_PRESS_MS = 300;
const ARRIVED_MS = 3600;
/** How often the management screen reads the team again while one of its games is being simulated. */
const TEAM_REFRESH_MS = 300;

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function healthTone(health: number, onFire: boolean): string {
  if (onFire || health < 30) return 'bad';
  return health < 65 ? 'worn' : 'good';
}

export function App() {
  const account = useAccount();
  const profiles = useProfiles(account);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<Session>({ key: 0, profileId: null, snapshot: null, mode: DEFAULT_GAME_MODE });
  const [controls, setControls] = useState<Controls>(DEFAULT_CONTROLS);
  const [game, setGame] = useState<Game | null>(null);
  const [running, setRunning] = useState(false);
  const [homeProfiles, setHomeProfiles] = useState(false);
  const [pickingMode, setPickingMode] = useState(false);
  const [mode, setMode] = useState<Mode>('home');
  useScreenViews(`/${mode}`, SCREENS);
  const [tab, setTab] = useState<Tab>('game');
  const [started, setStarted] = useState(false);
  const [mapOn, setMapOn] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [park, setPark] = useState<BallparkHud | null>(null);
  const [status, setStatus] = useState<GameStatus | null>(null);
  const [call, setCall] = useState('');
  const [homeRun, setHomeRun] = useState<number | null>(null);
  const [ruling, setRuling] = useState('');
  const [notice, setNotice] = useState('');
  const [training, setTraining] = useState<TrainingHud | null>(null);
  const [statToast, setStatToast] = useState('');
  const [statValues, setStatValues] = useState<PlayerStats | null>(null);
  const [thievingXp, setThievingXp] = useState(0);
  const [manage, setManage] = useState<ManagementView | null>(null);
  const [manageNote, setManageNote] = useState('');
  const [storeId, setStoreId] = useState(0);
  const [store, setStore] = useState<StoreView | null>(null);
  const [storeNote, setStoreNote] = useState('');
  const [standId, setStandId] = useState(0);
  const [stand, setStand] = useState<ConcessionView | null>(null);
  const [standNote, setStandNote] = useState('');
  const [scoutId, setScoutId] = useState(0);
  const [scout, setScout] = useState<ScoutOfferView | null>(null);
  const [menuNote, setMenuNote] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [pendingSave, setPendingSave] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lockRefused, setLockRefused] = useState(false);
  const [arrived, setArrived] = useState('');

  const playOnStart = useRef(false);
  const releasing = useRef(false);
  const lastEscape = useRef({ at: -Infinity, backToPlay: false });
  const escapeRef = useRef<(source: 'key' | 'unlock') => void>(() => {});
  const mapKeyRef = useRef<() => void>(() => {});
  const latest = useRef({ game, controls, mapOn, profiles, session });
  latest.current = { game, controls, mapOn, profiles, session };
  const active = profiles.list.find((profile) => profile.id === session.profileId) ?? null;
  const gameMode = session.snapshot?.mode ?? session.mode;
  const rules = gameModeRules(gameMode);

  const relock = (instance: Game) => {
    if (touchDevice || document.pointerLockElement === instance.canvas) return;
    instance.canvas.requestPointerLock()?.catch(() => setLockRefused(true));
  };

  const enter = (instance: Game) => {
    setLockRefused(false);
    setMode('playing');
    relock(instance);
  };

  const release = () => {
    if (!document.pointerLockElement) return;
    releasing.current = true;
    document.exitPointerLock();
  };

  useEffect(() => {
    const element = container.current;
    if (!element || !running) return;
    let instance: Game | null = null;
    const onLockChange = () => {
      if (instance && document.pointerLockElement === instance.canvas) {
        setLockRefused(false);
        setMode('playing');
        return;
      }
      const ours = releasing.current;
      releasing.current = false;
      if (!ours && document.visibilityState === 'visible' && document.hasFocus()) {
        escapeRef.current('unlock');
        return;
      }
      setMode((current) => (current === 'playing' ? 'paused' : current));
      setTab('game');
    };
    const onLockError = () => setLockRefused(true);
    const build = () => {
      const built = new Game(element, { controls: latest.current.controls, snapshot: session.snapshot, mode: session.mode });
      instance = built;
      built.input.onToggleNight = () => built.setNight(!built.night);
      built.input.onToggleMap = () => setMapOn((on) => !on);
      built.onPrompt = setPrompt;
      built.onBallpark = setPark;
      built.onStatus = setStatus;
      built.onTraining = setTraining;
      built.onStore = () => setStoreId((id) => id + 1);
      built.onConcession = () => setStandId((id) => id + 1);
      built.onScout = () => setScoutId((id) => id + 1);
      built.onArrive = (destination) => setArrived(`Arrived at ${destination.label}`);
      built.start();
      setMapOn(session.snapshot?.minimap ?? true);
      setPark(null);
      setTraining(null);
      setGame(built);
      document.addEventListener('pointerlockchange', onLockChange);
      document.addEventListener('pointerlockerror', onLockError);
      if (playOnStart.current) {
        playOnStart.current = false;
        enter(built);
      }
    };
    let cancelled = false;
    let frame = 0;
    void loadModels().then(() => {
      if (cancelled) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(build);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (!instance) return;
      const built = instance;
      document.removeEventListener('pointerlockchange', onLockChange);
      document.removeEventListener('pointerlockerror', onLockError);
      if (document.pointerLockElement === built.canvas) document.exitPointerLock();
      built.dispose();
      setGame((current) => (current === built ? null : current));
    };
  }, [session.key, running]);

  useEffect(() => {
    game?.setPaused(mode !== 'playing');
    if (mode === 'playing') setStarted(true);
  }, [game, mode]);

  const lastMode = useRef(mode);
  useEffect(() => {
    const was = lastMode.current;
    lastMode.current = mode;
    if (was === 'playing' && mode !== 'home') audio.play('ui.open');
    else if (was !== 'home' && mode === 'playing') audio.play('ui.close');
  }, [mode]);

  const boardOpen = !!park?.board;
  const lastBoard = useRef(boardOpen);
  useEffect(() => {
    if (boardOpen !== lastBoard.current && mode === 'playing') audio.play(boardOpen ? 'ui.open' : 'ui.close');
    lastBoard.current = boardOpen;
  }, [boardOpen]);

  const turnedDown = (note: string, moneyBefore: number) => {
    if (note && game?.economy.money === moneyBefore && deniedNote(note)) audio.play('ui.denied');
  };

  useEffect(() => {
    game?.input.setControls(controls);
  }, [game, controls]);

  useEffect(() => {
    game?.setMinimap(mode === 'playing' && mapOn ? map.current : null);
  }, [game, mode, mapOn]);

  useEffect(() => {
    game?.setMapOpen(mode === 'map');
  }, [game, mode]);

  useEffect(() => {
    if (!arrived) return;
    const timer = window.setTimeout(() => setArrived(''), ARRIVED_MS);
    return () => window.clearTimeout(timer);
  }, [arrived]);

  const callId = park?.callId ?? 0;
  useEffect(() => {
    if (!callId || !park) return;
    setCall(park.call);
    const timer = window.setTimeout(() => setCall(''), 3200);
    return () => window.clearTimeout(timer);
  }, [callId]);

  const homeRunId = park?.homeRunId ?? 0;
  useEffect(() => {
    if (!homeRunId || !park) return;
    setHomeRun(park.homeRunFeet);
    const timer = window.setTimeout(() => setHomeRun(null), 4200);
    return () => window.clearTimeout(timer);
  }, [homeRunId]);

  const rulingId = park?.rulingId ?? 0;
  useEffect(() => {
    if (!rulingId || !park) return;
    setRuling(park.ruling);
    const timer = window.setTimeout(() => setRuling(''), 2600);
    return () => window.clearTimeout(timer);
  }, [rulingId]);

  const noticeId = park?.noticeId ?? 0;
  useEffect(() => {
    if (!noticeId || !park) return;
    setNotice(park.notice);
    const timer = window.setTimeout(() => setNotice(''), 3600);
    return () => window.clearTimeout(timer);
  }, [noticeId]);

  const statToastId = training?.toastId ?? 0;
  useEffect(() => {
    if (!statToastId || !training) return;
    setStatToast(training.toast);
    const timer = window.setTimeout(() => setStatToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [statToastId]);

  const thievingToastId = status?.thievingToastId ?? 0;
  const pendingThieving = useRef('');
  useEffect(() => {
    if (thievingToastId && status) pendingThieving.current = status.thievingToast;
  }, [thievingToastId]);
  useEffect(() => {
    if (mode !== 'playing' || !pendingThieving.current) return;
    setStatToast(pendingThieving.current);
    pendingThieving.current = '';
    const timer = window.setTimeout(() => setStatToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [mode, thievingToastId]);

  useEffect(() => {
    if (mode !== 'paused' || (tab !== 'stats' && tab !== 'sandbox') || !game) return;
    setStatValues(game.statValues());
    setThievingXp(game.thievingXp);
  }, [mode, tab, game]);

  const changeStat = (stat: Stat, value: number) => {
    if (!game?.editStat(stat, value)) return;
    setStatValues(game.statValues());
  };

  const changeThieving = (level: number) => {
    if (!game?.editThieving(level)) return;
    setThievingXp(game.thievingXp);
  };

  const manageId = park?.manageId ?? 0;
  useEffect(() => {
    if (!manageId || !game) return;
    setManage(game.management());
    setManageNote('');
    setMode('managing');
    release();
  }, [manageId]);

  const teamBusy = mode === 'managing' && !!manage?.team?.busy;
  useEffect(() => {
    if (!teamBusy || !game) return;
    const timer = window.setInterval(() => setManage(game.management()), TEAM_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [teamBusy, game]);

  const openMap = () => {
    if (!game) return;
    setMode('map');
    release();
  };

  const closeMap = () => {
    if (game) enter(game);
  };

  mapKeyRef.current = () => {
    if (signingIn) return;
    if (mode === 'playing') openMap();
    else if (mode === 'map') closeMap();
  };

  const closeManage = () => {
    setManage(null);
    if (game) enter(game);
  };

  useEffect(() => {
    if (!storeId || !game) return;
    const view = game.storeView();
    if (!view) return;
    setStore(view);
    setStoreNote('');
    setMode('store');
    release();
  }, [storeId]);

  useEffect(() => {
    if (!standId || !game) return;
    const view = game.concessionView();
    if (!view) return;
    setStand(view);
    setStandNote('');
    setMode('concession');
    release();
  }, [standId]);

  useEffect(() => {
    if (!scoutId || !game) return;
    const view = game.scoutOffer();
    if (!view) return;
    setScout(view);
    setMode('scout');
    release();
  }, [scoutId]);

  const answerScout = (accept: boolean, position: GamePosition, entire: boolean) => {
    game?.answerScout(accept, position, entire);
    setScout(null);
    if (game) enter(game);
  };

  const closeStand = () => {
    game?.closeConcession();
    setStand(null);
    if (game) enter(game);
  };

  const standAct = (action: ConcessionAction) => {
    if (!game) return;
    const before = game.economy.money;
    const note = game.concessionAct(action);
    turnedDown(note, before);
    setStandNote(note);
    setStand(game.concessionView());
  };

  const closeStore = () => {
    game?.closeStore();
    setStore(null);
    if (game) enter(game);
  };

  const storeAct = (action: StoreAction) => {
    if (!game) return;
    const before = game.economy.money;
    const result = game.storeAct(action);
    turnedDown(result.note, before);
    if (result.close) {
      closeStore();
      return;
    }
    setStoreNote(result.note);
    setStore(game.storeView());
  };

  const buyLook = (look: Appearance) => {
    if (!game) return;
    const before = game.economy.money;
    const result = game.buyLook(look);
    turnedDown(result.note, before);
    if (result.close) {
      closeStore();
      return;
    }
    setStoreNote(result.note);
    setStore(game.storeView());
  };

  const buyCarLook = (look: CarLook) => {
    if (!game) return;
    const before = game.economy.money;
    const result = game.buyCarLook(look);
    turnedDown(result.note, before);
    if (result.close) {
      closeStore();
      return;
    }
    setStoreNote(result.note);
    setStore(game.storeView());
  };

  const manageAct = (action: ManagementAction) => {
    if (!game) return;
    const before = game.economy.money;
    const note = game.manage(action);
    turnedDown(note, before);
    setManageNote(note);
    setManage(game.management());
  };

  const saveData = useCallback(() => {
    const { game: current, controls: bindings, mapOn: minimap, session: { snapshot } } = latest.current;
    if (current) return { controls: bindings, snapshot: current.snapshot(minimap) };
    return snapshot ? { controls: bindings, snapshot } : null;
  }, []);

  const saveTo = useCallback(
    async (id: string, keepalive = false, data = saveData()) => {
      if (!data) return;
      const summary = await latest.current.profiles.save(id, data, keepalive);
      setMenuNote(`Saved to ${summary.name}.`);
    },
    [saveData],
  );

  const attach = (id: string) => {
    setSession((current) => ({ ...current, profileId: id }));
    rememberProfile(id);
    setChoosing(false);
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch {
      return;
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      setMenuNote('');
      if (!account.available) {
        setMenuNote("Saving isn't set up on this copy of the game.");
        return;
      }
      if (account.status !== 'signed-in') {
        setPendingSave(true);
        setSigningIn(true);
        return;
      }
      if (session.profileId) {
        await saveTo(session.profileId);
        return;
      }
      const list = await profiles.refresh();
      const data = saveData();
      if (!data) return;
      if (list.length === 0) {
        const summary = await profiles.create('Default', data);
        attach(summary.id);
        setMenuNote('Saved to a new profile called Default. Autosave is on.');
        return;
      }
      setChoosing(true);
      setTab('profiles');
    });

  useEffect(() => {
    if (!pendingSave || account.status !== 'signed-in') return;
    setPendingSave(false);
    setSigningIn(false);
    void save();
  }, [pendingSave, account.status]);

  useEffect(() => {
    if (account.status === 'signed-out' && session.profileId) {
      setSession((current) => ({ ...current, profileId: null }));
      rememberProfile(null);
    }
  }, [account.status]);

  const autosaving = Boolean(active?.autosave);
  useEffect(() => {
    if (!autosaving || !session.profileId || mode === 'home') return;
    const id = session.profileId;
    const timer = window.setInterval(() => void saveTo(id).catch(() => undefined), AUTOSAVE_MS);
    return () => window.clearInterval(timer);
  }, [autosaving, session.profileId, mode, saveTo]);

  useEffect(() => {
    if (autosaving && session.profileId && mode === 'paused') void saveTo(session.profileId).catch(() => undefined);
  }, [mode]);

  useEffect(() => {
    if (!autosaving || !session.profileId) return;
    const id = session.profileId;
    const onHide = () => {
      if (document.visibilityState === 'hidden') void saveTo(id, true).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [autosaving, session.profileId, saveTo]);

  const load = (id: string) =>
    run(async () => {
      if (session.profileId && active?.autosave) await saveTo(session.profileId);
      const profile = await profiles.load(id);
      rememberProfile(id);
      setControls(profile.controls);
      setSession((current) => ({ ...current, key: current.key + 1, profileId: id, snapshot: profile.snapshot }));
      setRunning(true);
      setHomeProfiles(false);
      setPickingMode(false);
      setChoosing(false);
      setStarted(true);
      setMode('paused');
      setTab('game');
      setMenuNote(`Loaded ${profile.name}.`);
    });

  const saveOver = (id: string) =>
    run(async () => {
      await saveTo(id);
      attach(id);
      setTab('game');
    });

  const saveNew = (name: string) =>
    run(async () => {
      const data = saveData();
      if (!data) return;
      const summary = await profiles.create(name, data);
      attach(summary.id);
      setMenuNote(`Saved to ${summary.name}. Autosave is on.`);
      setTab('game');
    });

  const resume = () => {
    setMenuNote('');
    setChoosing(false);
    if (game) {
      enter(game);
      return;
    }
    playOnStart.current = true;
    setRunning(true);
  };

  const pause = () => {
    release();
    setMode('paused');
    setTab('game');
  };

  escapeRef.current = (source) => {
    const now = performance.now();
    if (now - lastEscape.current.at < ESCAPE_PRESS_MS) {
      if (source === 'unlock' && lastEscape.current.backToPlay && game) setLockRefused(true);
      return;
    }
    const closedBoard = mode === 'playing' && !signingIn && !!game && !!park?.board;
    const backToPlay = closedBoard || mode === 'managing' || mode === 'store' || mode === 'concession' || mode === 'scout' || mode === 'map' || mode === 'paused';
    lastEscape.current = { at: now, backToPlay };
    if (signingIn) {
      setSigningIn(false);
      setPendingSave(false);
      if (mode === 'paused' && game) resume();
      return;
    }
    if (mode === 'home') {
      setHomeProfiles(false);
      setPickingMode(false);
    } else if (mode === 'managing') closeManage();
    else if (mode === 'store') closeStore();
    else if (mode === 'concession') closeStand();
    else if (mode === 'scout') answerScout(false, scout?.position ?? 'shortstop', scout?.entire ?? false);
    else if (mode === 'map') closeMap();
    else if (mode === 'paused') resume();
    else if (closedBoard && game) {
      game.closeBoard();
      relock(game);
    } else pause();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { game: current, controls: bindings } = latest.current;
      if (event.repeat || current?.input.capture) return;
      if (event.code === 'Escape') escapeRef.current('key');
      else if (bindings.keys.map.includes(event.code) && !(event.target instanceof HTMLInputElement)) mapKeyRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const awaitingLock = mode === 'playing' && lockRefused && !touchDevice && game !== null;
  useEffect(() => {
    if (!awaitingLock || !game) return;
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && event.code !== 'Escape' && !latest.current.controls.keys.map.includes(event.code)) relock(game);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [awaitingLock, game]);

  const goHome = () => {
    const data = saveData();
    if (autosaving && session.profileId && data) void saveTo(session.profileId, false, data).catch(() => undefined);
    if (data) setSession((current) => ({ ...current, snapshot: data.snapshot }));
    setRunning(false);
    setMode('home');
    setMenuNote('');
    setChoosing(false);
  };

  const signOut = async () => {
    if (autosaving && session.profileId) await saveTo(session.profileId).catch(() => undefined);
    await account.signOut();
    setMenuNote('Signed out. Your progress here stays until you leave or refresh.');
  };

  const deleteAccount = async (auth: AuthSession) => {
    setSession((current) => ({ ...current, profileId: null }));
    rememberProfile(null);
    setChoosing(false);
    await requestAccountDeletion(account.apiUrl, auth.accessToken);
  };

  const newGame = (picked: GameMode) => {
    setSession((current) => ({ key: current.key + 1, profileId: null, snapshot: null, mode: picked }));
    setControls(DEFAULT_CONTROLS);
    setPickingMode(false);
    rememberProfile(null);
    playOnStart.current = true;
    setRunning(true);
  };

  const remembered = profiles.list.find((profile) => profile.id === lastProfile()) ?? null;
  const useKey = keyLabel(controls.keys.use[0] ?? 'KeyE');
  const boostKey = keyLabel(controls.keys.sprint[0] ?? 'ShiftLeft');
  const mapKey = keyLabel(controls.keys.map[0] ?? 'KeyG');
  const shownPrompt = touchDevice
    ? park?.autoThrow
      ? 'Drag to look along the throw, tap a fielder to throw to them'
      : prompt.replace(/^E\s+/, '').replace('with the mouse', 'by dragging').replace('left click', park?.throwing ? 'Throw' : park?.pitching?.onMound ? 'Pitch' : 'Swing').replace('{dive}', 'Dive').replace('{steal}', 'Steal').replace('{jump}', 'Jump').replace('{pick}', 'top left')
    : prompt.replace(/^E\s+/, `${useKey}  `).replace('{dive}', keyLabel(controls.keys.dive[0] ?? 'KeyQ')).replace('{steal}', keyLabel(controls.keys.steal[0] ?? 'KeyT')).replace('{jump}', keyLabel(controls.keys.jump[0] ?? 'Space')).replace('{pick}', '1 to 5');
  const playing = mode === 'playing';
  const swing = park?.swing ?? training?.swing ?? null;
  const tabs: Tab[] = rules.sandboxSettings
    ? ['game', 'profiles', 'controls', 'stats', 'schedule', 'sandbox', 'sound', 'wiki']
    : ['game', 'profiles', 'controls', 'stats', 'schedule', 'sound', 'wiki'];
  const statsHint = rules.canEditStats
    ? 'Train in the weight room and batting cages once the ballpark has them, or set stats in the Sandbox tab.'
    : 'In a Standard game the baseball stats only grow by training: Strength and Speed in the weight room, Contact in the batting cages.';
  const signedIn = account.status === 'signed-in';

  return (
    <div className="game" ref={container}>
      {(mode === 'home' || !game) && <HomeBackdrop />}
      {game && touchDevice && playing && (
        <TouchControls input={game.input} batting={(park?.batting ?? false) || !!training?.station} boost={status !== null && status.boost !== null} leaps={status?.leaps ?? false} driving={status !== null && status.vehicleHealth !== null} headlights={status?.headlights === true} throwing={park?.throwing ?? false} picking={park?.autoThrow ?? false} pitching={park?.pitching?.onMound ?? false} steal={playing && !!status?.steal} shoot={playing && !!status?.gunReady} />
      )}
      {playing && game && <SaleFeed listen={game.listenSales} />}
      {playing && prompt && !park?.board && <div className="game__prompt">{shownPrompt}</div>}
      {playing && call && <div className="game__call">{call}</div>}
      {playing && notice && <div className="game__notice">{notice}</div>}
      {playing && arrived && !notice && <div className="game__notice">{arrived}</div>}
      {playing && training?.station && <TrainingPanel hud={training} touch={touchDevice} useKey={useKey} />}
      {playing && statToast && <div className="game__stat-toast">{statToast}</div>}
      {playing && (park?.pitching || park?.game) && game && (
        <PitchingBoard hud={park.pitching} board={park.game ? <GameScoreboard hud={park.game} /> : undefined} touch={touchDevice} onPick={(key) => game.pickPitch(key)} />
      )}
      {playing && ruling && <div className={`game__ruling game__ruling--${ruling === 'OUT' || ruling === 'STRIKEOUT' ? 'out' : 'safe'}`}>{ruling}</div>}
      {playing && homeRun !== null && (
        <div className="game__homerun">
          <strong>HOME RUN!</strong>
          <span>{homeRun} ft</span>
        </div>
      )}
      {playing && park?.board && game && (
        <div className="game__board">
          <h2>{park.boardTitle}</h2>
          {park.boardNote && <p className="game__difficulty">{park.boardNote}</p>}
          {park.options.map((option) => (
            <button
              type="button"
              key={option.key}
              className={`game__option${option.selected ? ' game__option--selected' : ''}`}
              disabled={option.disabled}
              aria-pressed={option.selected ?? undefined}
              {...pressHandlers(() => game.chooseBoard(option.key))}
            >
              <kbd>{option.key}</kbd>
              {option.label}
            </button>
          ))}
          <p>{touchDevice ? 'Tap Use to close.' : `Press ${useKey} or Esc to close.`}</p>
        </div>
      )}
      {awaitingLock && game && (
        <button type="button" className="game__relock" onPointerDown={() => relock(game)}>
          <span>Click to resume</span>
        </button>
      )}
      {playing && swing && <SwingSnapshotPanel snapshot={swing} underMap={mapOn} />}
      {playing && mapOn && <canvas className={`game__map${swing ? ' game__map--beside-swing' : ''}`} ref={map} aria-label="Minimap" />}
      {playing && status?.gunReady && <span className="game__crosshair" aria-hidden="true" />}
      {playing && status?.race && !status.race.finished && (status.race.countdown !== null || status.race.seconds === 0) && (
        <span className={`game__race-light${status.race.countdown === null ? ' game__race-light--go' : ''}`} aria-live="assertive">
          {status.race.countdown ?? 'Go'}
        </span>
      )}
      {mode !== 'home' && (
        <div className="game__hud">
          {status && <span className="game__money">{formatMoney(status.money)}</span>}
          {park?.practicing && park.timeLeft !== null && <span className="game__money">Practice {clock(park.timeLeft)}</span>}
          {game && <GameClockChip clock={game.clock} night={!!status?.night} />}
          {status?.gameReminder && <span className="game__money">{status.gameReminder}</span>}
          {status?.delivery && (
            <span className="game__money">
              Pizza {formatMoney(status.delivery.payout)}, {clock(status.delivery.secondsLeft)}
            </span>
          )}
          {playing && status && status.vehicleHealth !== null && (
            <span className={`game__health game__health--${healthTone(status.vehicleHealth, status.onFire)}`}>
              <span className="game__health-bar" style={{ width: `${status.vehicleHealth}%` }} />
              <span className="game__health-label">{status.onFire ? 'On fire' : `Vehicle ${status.vehicleHealth}%`}</span>
            </span>
          )}
          {playing && status && status.boost !== null && (
            <span className={`game__boost${status.boosting ? ' game__boost--on' : ''}`}>
              <span className="game__boost-bar" style={{ width: `${Math.round(status.boost * 100)}%` }} />
              <span className="game__health-label">{touchDevice ? 'Boost' : `Boost (${boostKey})`}</span>
            </span>
          )}
          {status?.wanted && <WantedStars wanted={status.wanted} />}
          {playing && status?.race && (
            <span className="game__race">
              {status.race.finished ? 'Finished' : 'Race'} {ordinal(status.race.place)} of {status.race.racers}, {clock(status.race.seconds)}
            </span>
          )}
          {playing && status?.route && (
            <span className="game__route">
              {status.route.label} {status.route.metres < 1000 ? `${Math.max(10, status.route.metres)} m` : `${(status.route.metres / 1000).toFixed(1)} km`}
            </span>
          )}
          <span className="game__spacer" />
          {playing && (
            <>
              <button type="button" className="game__chip" {...pressHandlers(openMap)}>
                {touchDevice ? 'Map' : `Map (${mapKey})`}
              </button>
              <button type="button" className="game__chip" {...pressHandlers(() => setMapOn((on) => !on))}>
                {mapOn ? 'Hide minimap' : 'Minimap'}
              </button>
              <button type="button" className="game__chip" {...pressHandlers(() => game?.input.onToggleNight())}>
                {status?.night ? 'Day' : 'Night'}
              </button>
              {touchDevice && (
                <button type="button" className="game__chip" {...pressHandlers(pause)}>
                  Pause
                </button>
              )}
            </>
          )}
        </div>
      )}

      {mode === 'home' && homeProfiles && (
        <div className="game__panel game__panel--home">
          <div className="game__card menu menu--home-profiles">
            <div className="menu__row">
              <h2 className="menu__title">Profiles</h2>
              <button type="button" className="menu__link" onClick={() => setHomeProfiles(false)}>
                Back
              </button>
            </div>
            <ProfilesPanel
              account={account}
              profiles={profiles}
              activeId={session.profileId}
              mode={gameMode}
              choosing={false}
              busy={busy}
              onLoad={(id) => void load(id)}
              onSaveOver={(id) => void saveOver(id)}
              onSaveNew={(name) => void saveNew(name)}
              onSignIn={() => setSigningIn(true)}
              onDeleteAccount={deleteAccount}
            />
          </div>
        </div>
      )}

      {mode === 'home' && pickingMode && (
        <div className="game__panel game__panel--home">
          <div className="game__card menu menu--modes">
            <div className="menu__row">
              <h2 className="menu__title">New game</h2>
              <button type="button" className="menu__link" onClick={() => setPickingMode(false)}>
                Back
              </button>
            </div>
            <p className="menu__hint">Pick how to play. The mode stays with this game and its save.</p>
            {started && (
              <p className="menu__notice">
                {active ? `This leaves your ${rules.name} game. ${active.name} keeps it as of its last save.` : `This replaces your ${rules.name} game, which isn't saved.`}
              </p>
            )}
            <div className="menu__stack">
              {GAME_MODES.map((option) => (
                <button type="button" key={option} className="menu__mode" onClick={() => newGame(option)}>
                  <strong>{gameModeRules(option).name}</strong>
                  <span>{gameModeRules(option).blurb}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'home' && !homeProfiles && !pickingMode && (
        <div className="game__panel game__panel--home">
          <div className="game__card">
            <h1>Open World Baseball Sim</h1>
            <p>
              Explore the city on foot, or walk up to any parked car, truck or bus and drive it away. The ballpark fills
              the blocks just south of the park: buy practice time at the board, or buy the whole field.
            </p>
            <div className="menu__stack">
              <button type="button" className="game__play" onClick={started ? resume : () => setPickingMode(true)} disabled={running && !game}>
                {running && !game ? 'Loading' : started ? `Continue ${rules.name} game` : 'Play'}
              </button>
              {started && (
                <button type="button" className="menu__button" onClick={() => setPickingMode(true)}>
                  New game
                </button>
              )}
              {signedIn && remembered && remembered.id !== session.profileId && (
                <button type="button" className="menu__button" disabled={busy} onClick={() => void load(remembered.id)}>
                  Load {remembered.name}
                </button>
              )}
              {signedIn && profiles.list.length > 0 && (
                <button
                  type="button"
                  className="menu__link"
                  onClick={() => setHomeProfiles(true)}
                >
                  All profiles
                </button>
              )}
              {account.available && account.status === 'signed-out' && (
                <button type="button" className="menu__link" onClick={() => setSigningIn(true)}>
                  Sign in to load a save
                </button>
              )}
              {analyticsBuiltIn && <ConsentSettingsButton className="menu__link" />}
            </div>
            {!signedIn && <p className="menu__hint">No account needed to play. Without one the game starts over on every refresh.</p>}
          </div>
        </div>
      )}

      {mode === 'paused' && game && (
        <div className="game__panel">
          <div className={`game__card menu menu--pause menu--${tab}`}>
            <div className="menu__top">
              <div className="menu__tabs" role="tablist">
                {tabs.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={tab === name}
                    className={`menu__tab${tab === name ? ' menu__tab--on' : ''}`}
                    onClick={() => setTab(name)}
                  >
                    {TAB_NAMES[name]}
                  </button>
                ))}
              </div>
              <button type="button" className="menu__close" aria-label="Close menu" onClick={resume}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {tab === 'game' && (
              <div className="menu__stack">
                <p className="menu__hint">
                  {rules.name} game
                  {active ? `, playing ${active.name}${active.autosave ? ', autosave on' : ''}` : ''}
                </p>
                <button type="button" className="game__play" onClick={resume}>
                  Resume
                </button>
                <button type="button" className="menu__button" onClick={() => void save()} disabled={busy}>
                  {busy ? 'Saving' : 'Save'}
                </button>
                <button type="button" className="menu__button" onClick={goHome}>
                  Home
                </button>
                {signedIn && (
                  <button type="button" className="menu__link" onClick={() => void signOut()} disabled={busy}>
                    Sign out{account.email ? ` of ${account.email}` : ''}
                  </button>
                )}
                {analyticsBuiltIn && <ConsentSettingsButton className="menu__link" />}
                {menuNote && <p className="menu__notice">{menuNote}</p>}
                {profiles.error && <p className="menu__error">{profiles.error}</p>}
              </div>
            )}
            {tab === 'profiles' && (
              <ProfilesPanel
                account={account}
                profiles={profiles}
                activeId={session.profileId}
                mode={gameMode}
                choosing={choosing}
                busy={busy}
                onLoad={(id) => void load(id)}
                onSaveOver={(id) => void saveOver(id)}
                onSaveNew={(name) => void saveNew(name)}
                onSignIn={() => setSigningIn(true)}
                onDeleteAccount={deleteAccount}
              />
            )}
            {tab === 'controls' && <ControlsPanel input={game.input} controls={controls} onChange={setControls} />}
            {tab === 'stats' && statValues && <StatsPanel stats={statValues} thievingXp={thievingXp} editable={false} hint={statsHint} onChange={changeStat} onThievingChange={changeThieving} />}
            {tab === 'sandbox' && rules.sandboxSettings && statValues && (
              <SandboxPanel stats={statValues} thievingXp={thievingXp} onStatChange={changeStat} onThievingChange={changeThieving} clock={game.clock} onAutomaticTimeChange={(on) => game.setAutomaticTime(on)}
                plotSale={() => game.plotSale()}
                onBuyAllPlots={() => {
                  const before = game.economy.money;
                  const note = game.buyAllPlots();
                  turnedDown(note, before);
                  return note;
                }}
                momentum={() => game.momentum()}
                onMomentumChange={(value) => game.setMomentum(value)}
              />
            )}
            {tab === 'schedule' && <SchedulePanel view={game.scheduleView()} />}
            {tab === 'sound' && <SoundPanel />}
            {tab === 'wiki' && <WikiPanel controls={controls} mode={gameMode} touch={touchDevice} />}
          </div>
        </div>
      )}

      {mode === 'map' && game && <WorldMapScreen game={game} touch={touchDevice} mapKey={mapKey} onClose={closeMap} />}

      {mode === 'managing' && manage && (
        <ManagementPanel key={manageId} view={manage} note={manageNote} tab={park?.manageTab ?? 'ballpark'} onAction={manageAct} onClose={closeManage} />
      )}
      {mode === 'scout' && scout && <ScoutPanel offer={scout} onAnswer={answerScout} />}
      {mode === 'concession' && stand && <ConcessionPanel view={stand} note={standNote} onAction={standAct} onClose={closeStand} />}
      {mode === 'store' && store && game && store.barber && (
        <BarberPanel title={store.title} money={store.money} saved={game.look()} note={storeNote} onPreview={(look) => game.previewLook(look)} onBuy={buyLook} onClose={closeStore} />
      )}
      {mode === 'store' && store && game && store.garage?.editing && (
        <CarPanel
          title={store.title}
          name={store.garage.name}
          money={store.money}
          saved={store.garage.saved}
          owner={store.garage.owner}
          sport={store.garage.sport}
          note={storeNote}
          onPreview={(look) => game.previewCar(look)}
          onBuy={buyCarLook}
          onClose={closeStore}
        />
      )}
      {mode === 'store' && store && !store.barber && !store.garage?.editing && <StorePanel view={store} note={storeNote} onAction={storeAct} onClose={closeStore} />}

      {signingIn && account.available && !signedIn && (
        <div className="game__panel game__panel--top">
          <div className="signin">
            <SignInScreen
              appName="Open World Baseball Sim"
              footer={
                <button
                  type="button"
                  className="menu__link"
                  onClick={() => {
                    setSigningIn(false);
                    setPendingSave(false);
                  }}
                >
                  Not now
                </button>
              }
              onSignedIn={() => setSigningIn(false)}
            />
          </div>
        </div>
      )}
      <ConsentPrompt />
    </div>
  );
}
