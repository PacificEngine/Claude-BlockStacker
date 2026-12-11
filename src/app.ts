import { Music } from './audio/music';
import { musicIntensity } from './audio/music-params';
import { playlistFor } from './audio/playlist';
import { oneMoveSoundPerFrame, playSfx } from './audio/sfx';
import { Synth } from './audio/synth';
import { Game } from './core/game';
import type { GameState, GameStatus } from './core/game';
import { modeRules } from './core/modes';
import type { Action, InputEvent, ModeId } from './core/types';
import { createGamepadPoller } from './input/gamepad';
import { attachKeyboard } from './input/keyboard';
import { TOUCH_RESERVE, createTouchPads } from './input/touch';
import { FIXED_STEP_MS, stepsFor } from './loop';
import { Effects } from './render/effects';
import { computeLayout } from './render/layout';
import type { Layout } from './render/layout';
import { render } from './render/renderer';
import { themeById } from './render/theme';
import type { Theme } from './render/theme';
import { addScore, loadHighScores, rankOf, saveHighScores } from './storage/highscores';
import type { HighScores, ScoreEntry } from './storage/highscores';
import { loadSettings, saveSettings } from './storage/settings';
import type { KeyValueStore, Settings } from './storage/settings';
import { button, el } from './ui/dom';
import { gameOverScreen } from './ui/game-over';
import type { SaveScore } from './ui/game-over';
import { highScoresScreen } from './ui/highscores-screen';
import { Screens, menuScreen, pauseScreen } from './ui/screens';
import { settingsScreen } from './ui/settings-screen';

export { FIXED_STEP_MS, MAX_FRAME_MS, stepsFor } from './loop';

type ScreenId = 'menu' | 'settings' | 'highScores' | 'game';

const MUTE_CODE = 'KeyM';
const PRESS_TO_START = 'Press any key to start';
const TAP_TO_START = 'Tap to start';
const BACK_CODE = 'Escape';
const PAUSE_PRESS: InputEvent = { action: 'pause', pressed: true };
const NO_BINDINGS: Record<Action, string[]> = {
  left: [],
  right: [],
  softDrop: [],
  hardDrop: [],
  rotateCW: [],
  rotateCCW: [],
  hold: [],
  pause: [],
};
const DISCARDING_STORE: KeyValueStore = { getItem: () => null, setItem: () => undefined };

function browserStore(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    return DISCARDING_STORE;
  }
}

const intensityOf = (state: GameState): number =>
  musicIntensity(state.mode, state.level, state.lines, state.elapsedMs);

function resultEntry(state: GameState): ScoreEntry | null {
  if (state.mode === 'sprint' && state.finishReason !== 'goal') return null;
  return { name: '', score: state.score, timeMs: state.elapsedMs, lines: state.lines, level: state.level, at: Date.now() };
}

const isTextField = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement && target.type === 'text';

class App {
  private readonly store = browserStore();
  private settings: Settings;
  private highScores: HighScores;
  private theme: Theme;
  private readonly canvas = el('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private layout: Layout = computeLayout(0, 0);
  private readonly screens: Screens;
  private readonly muteButton: HTMLButtonElement;
  private readonly synth = new Synth();
  private readonly music = new Music(this.synth);
  private readonly inputQueue: InputEvent[] = [];
  private readonly effects = new Effects();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly gamepad = createGamepadPoller((event) => this.route(event));
  private readonly touchPads = createTouchPads((event) => this.route(event));
  private readonly pauseButton: HTMLButtonElement;
  private touchMode = window.matchMedia('(pointer: coarse)').matches;
  private screen: ScreenId = 'menu';
  private game: Game | null = null;
  private mode: ModeId = 'marathon';
  private status: GameStatus | null = null;
  private accumulatorMs = 0;
  private lastFrameAt: number | null = null;
  private audioReady = false;
  private musicPending = false;
  private syncSettingsScreen: ((settings: Settings) => void) | null = null;

  constructor(root: HTMLElement) {
    this.settings = loadSettings(this.store);
    this.highScores = loadHighScores(this.store);
    this.theme = themeById(this.settings.themeId);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    root.append(this.canvas);
    this.screens = new Screens(root);
    this.muteButton = button('', () => this.onMuteButton(), 'button mute-button');
    this.pauseButton = button('Pause', () => this.route(PAUSE_PRESS), 'button touch-pause');
    root.append(this.touchPads.root, this.pauseButton, this.muteButton);
  }

  start(): void {
    this.applySettings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', () => this.unlockAudio(), true);
    window.addEventListener('pointerdown', () => this.unlockAudio(), true);
    window.addEventListener('pointerdown', (event) => this.onPointerDown(event), true);
    window.addEventListener('blur', () => this.touchPads.releaseAll());
    this.canvas.addEventListener('pointerdown', () => this.beginGame());
    document.documentElement.toggleAttribute('data-touch', this.touchMode);
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('visibilitychange', () => this.onVisibilityChange());
    attachKeyboard(window, () => (this.gameKeysActive() ? this.settings.bindings : NO_BINDINGS), (event) => this.route(event));
    this.showMenu();
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const frameMs = this.lastFrameAt === null ? 0 : now - this.lastFrameAt;
    this.lastFrameAt = now;
    this.gamepad.poll();
    if (this.game) this.runGame(this.game, frameMs);
  };

  private runGame(game: Game, frameMs: number): void {
    for (const event of this.inputQueue) game.handle(event);
    this.inputQueue.length = 0;
    const { steps, remainder } = stepsFor(this.accumulatorMs, frameMs);
    this.accumulatorMs = remainder;
    for (let step = 0; step < steps; step++) game.update(FIXED_STEP_MS);
    const events = game.drainEvents();
    for (const event of oneMoveSoundPerFrame(events)) playSfx(this.synth, event);
    const state = game.state;
    this.effects.add(events, state.elapsedMs);
    this.music.setIntensity(intensityOf(state));
    render(this.ctx, state, this.theme, this.layout, this.settings.ghost, {
      bursts: this.effects.active(state.elapsedMs),
      nowMs: state.elapsedMs,
      reducedMotion: this.reducedMotion.matches,
      startPrompt: this.touchMode ? TAP_TO_START : PRESS_TO_START,
    });
    this.syncStatus(state);
  }

  private syncStatus(state: GameState): void {
    const previous = this.status;
    if (state.status === previous) return;
    this.status = state.status;
    this.syncTouchPads();
    if (state.status === 'paused') return this.showPause();
    if (previous === 'paused') this.hidePause();
    if (state.status === 'finished') this.finishGame(state);
  }

  private showPause(): void {
    this.music.pause();
    const actions = { resume: () => this.inputQueue.push(PAUSE_PRESS), menu: () => this.showMenu() };
    this.screens.show(pauseScreen(actions), 'solid');
  }

  private hidePause(): void {
    this.music.resume();
    this.screens.hide();
  }

  private gameKeysActive(): boolean {
    return this.game !== null && this.screen === 'game' && this.status !== 'finished';
  }

  private route(event: InputEvent): void {
    if (!this.gameKeysActive()) return;
    if (this.status === 'paused' && event.pressed && event.action !== 'pause') return;
    if (this.status === 'ready' && event.pressed) return this.beginGame();
    this.inputQueue.push(event);
  }

  private startGame(mode: ModeId): void {
    this.music.stop();
    this.mode = mode;
    this.game = new Game({
      mode: modeRules(mode),
      seed: Date.now(),
      timing: {
        autoRepeatDelayMs: this.settings.autoRepeatDelayMs,
        autoRepeatIntervalMs: this.settings.autoRepeatIntervalMs,
      },
    });
    this.status = this.game.state.status;
    this.effects.clear();
    this.inputQueue.length = 0;
    this.accumulatorMs = 0;
    this.screen = 'game';
    this.screens.hide();
    this.syncTouchPads();
    this.startMusic();
  }

  private startMusic(): void {
    if (!this.game) return;
    const state = this.game.state;
    if (state.status === 'finished') return;
    this.musicPending = !this.audioReady;
    if (this.musicPending) return;
    this.music.setIntensity(intensityOf(state));
    this.music.start(playlistFor(state.mode, this.settings.musicTracks));
    if (state.status === 'paused') this.music.pause();
  }

  private finishGame(state: GameState): void {
    this.music.stop();
    const actions = { playAgain: () => this.startGame(this.mode), menu: () => this.showMenu() };
    this.screens.show(gameOverScreen(state, this.scoreSaver(state), actions));
  }

  private scoreSaver(state: GameState): SaveScore | null {
    const entry = resultEntry(state);
    if (!entry || rankOf(this.highScores, state.mode, entry) === null) return null;
    return (name) => {
      const named = { ...entry, name };
      this.highScores = addScore(this.highScores, state.mode, named);
      saveHighScores(this.store, this.highScores);
      return { entries: this.highScores[state.mode], highlight: named };
    };
  }

  private leaveGame(): void {
    this.music.stop();
    this.musicPending = false;
    this.game = null;
    this.status = null;
    this.syncTouchPads();
    this.inputQueue.length = 0;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private showMenu(): void {
    this.leaveGame();
    this.screen = 'menu';
    this.syncSettingsScreen = null;
    this.screens.show(
      menuScreen({
        play: (mode) => this.startGame(mode),
        settings: () => this.showSettings(),
        highScores: () => this.showHighScores(),
      }),
    );
  }

  private showSettings(): void {
    this.screen = 'settings';
    const screen = settingsScreen(this.settings, {
      change: (next) => this.updateSettings(next),
      back: () => this.showMenu(),
    });
    this.syncSettingsScreen = screen.sync;
    this.screens.show(screen);
  }

  private showHighScores(): void {
    this.screen = 'highScores';
    this.screens.show(highScoresScreen(this.highScores, () => this.showMenu()));
  }

  private updateSettings(next: Settings): void {
    this.settings = next;
    saveSettings(this.store, next);
    this.applySettings();
  }

  private applySettings(): void {
    const { settings } = this;
    this.theme = themeById(settings.themeId);
    const rootStyle = document.documentElement;
    for (const [name, value] of Object.entries(this.theme.cssVars)) rootStyle.style.setProperty(name, value);
    rootStyle.toggleAttribute('data-uppercase', this.theme.panelText.uppercase);
    this.synth.setVolumes(settings.musicVolume, settings.sfxVolume, settings.muted);
    this.muteButton.textContent = settings.muted ? 'Unmute' : 'Mute';
    this.muteButton.setAttribute('aria-pressed', `${settings.muted}`);
  }

  private toggleMute(): void {
    this.updateSettings({ ...this.settings, muted: !this.settings.muted });
    this.syncSettingsScreen?.(this.settings);
  }

  private onMuteButton(): void {
    this.toggleMute();
    if (this.screen === 'game') this.muteButton.blur();
  }

  private unlockAudio(): void {
    this.synth.unlock();
    if (this.audioReady || this.synth.currentTime() === null) return;
    this.audioReady = true;
    this.synth.setVolumes(this.settings.musicVolume, this.settings.sfxVolume, this.settings.muted);
    if (this.musicPending) this.startMusic();
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.code === MUTE_CODE && !event.repeat && !isTextField(event.target)) return this.toggleMute();
    if (!event.metaKey && !event.ctrlKey && !event.altKey) this.beginGame();
    if (event.code === BACK_CODE && (this.screen === 'settings' || this.screen === 'highScores')) this.showMenu();
  }

  private onVisibilityChange(): void {
    if (document.visibilityState !== 'hidden' || !this.game) return;
    if (this.game.state.status !== 'playing') return;
    this.game.handle(PAUSE_PRESS);
    this.syncStatus(this.game.state);
  }

  private beginGame(): void {
    if (this.screen === 'game' && this.status === 'ready') this.game?.begin();
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'touch' || this.touchMode) return;
    this.touchMode = true;
    document.documentElement.toggleAttribute('data-touch', true);
    this.resize();
  }

  private syncTouchPads(): void {
    const playing = this.screen === 'game' && (this.status === 'ready' || this.status === 'playing');
    document.documentElement.toggleAttribute('data-playing', playing);
    this.pauseButton.hidden = this.status !== 'playing';
    if (!playing) this.touchPads.releaseAll();
  }

  private resize(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(width, height, this.touchMode ? TOUCH_RESERVE : undefined);
  }
}

export function startApp(root: HTMLElement): void {
  new App(root).start();
}
