import type { Life } from './life.ts';
import { PATTERNS } from './patterns.ts';
import { cleanText } from './lettering.ts';
import {
  DEFAULT_SCENE, createLife, patternScene, sceneFromHash, sceneToHash, sceneView, type Scene,
} from './scene.ts';
import { View } from './view.ts';

/** Generations per second for each position of the speed slider. */
const SPEEDS = [1, 2, 4, 8, 15, 30, 60, 120];
/** The starting figure stands still this long, so it can be read first. */
const HOLD_MS = 900;
/** At high speed, stop computing when a frame has taken this long and just run slower. */
const FRAME_BUDGET_MS = 10;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const playButton = $<HTMLButtonElement>('play');
const speedInput = $<HTMLInputElement>('speed');
const wrapInput = $<HTMLInputElement>('wrap');
const patternSelect = $<HTMLSelectElement>('pattern');
const textInput = $<HTMLInputElement>('text');
const shareButton = $<HTMLButtonElement>('share');
const message = $('message');

const view = new View($<HTMLCanvasElement>('field'));
let scene: Scene;
let life: Life;
let playing = false;
let nextStepAt = 0;
let dirty = true;

function load(next: Scene, { play = true, updateLink = true } = {}): void {
  scene = next;
  view.show(sceneView(scene));
  wrapInput.checked = scene.wrap;
  const { start } = scene;
  patternSelect.value = start.kind === 'pattern' ? start.pattern.id : '';
  if (start.kind === 'text') textInput.value = start.text;
  if (updateLink) history.replaceState(null, '', sceneToHash(scene));
  restart(play);
}

function restart(play: boolean): void {
  life = createLife(scene);
  say(note());
  setPlaying(play);
  nextStepAt = performance.now() + HOLD_MS;
  dirty = true;
}

function note(): string {
  const { start } = scene;
  if (start.kind === 'pattern') return start.pattern.note;
  if (start.kind === 'random') return `Random field no. ${start.seed}.`;
  return '';
}

function setPlaying(value: boolean): void {
  playing = value;
  playButton.textContent = playing ? 'Pause' : 'Play';
  nextStepAt = performance.now();
}

function togglePlaying(): void {
  if (playing) setPlaying(false);
  else if (life.state === 'extinct' || life.state === 'stable') restart(true);
  else setPlaying(true);
}

function say(text: string): void {
  if (message.textContent !== text) message.textContent = text;
}

function advance(): void {
  const before = life.state;
  const state = life.step();
  dirty = true;
  if (state === before) return;
  if (state === 'extinct') say(life.escaped ? 'Everything has flown off the field.' : `Every cell has died after ${life.generation.toLocaleString('en')} generations.`);
  else if (state === 'stable') say('Nothing changes any more.');
  else if (state === 'oscillating') say(`Now repeats every ${life.period} generations.`);
  if (state === 'extinct' || state === 'stable') setPlaying(false);
}

function frame(now: number): void {
  if (playing) {
    const interval = 1000 / SPEEDS[speedInput.valueAsNumber];
    const deadline = performance.now() + FRAME_BUDGET_MS;
    while (playing && nextStepAt <= now && performance.now() < deadline) {
      advance();
      nextStepAt += interval;
    }
    // After a hidden tab or a slow frame, carry on from here instead of catching up.
    if (nextStepAt < now) nextStepAt = now;
  }
  if (dirty) {
    dirty = false;
    view.draw(life);
    $('generation').textContent = life.generation.toLocaleString('en');
    $('population').textContent = life.population.toLocaleString('en');
  }
  requestAnimationFrame(frame);
}

function stepOnce(): void {
  setPlaying(false);
  advance();
}

function randomize(): void {
  const seed = Math.floor(Math.random() * 1_000_000);
  load({ start: { kind: 'random', seed }, wrap: wrapInput.checked });
}

function zoom(steps: number): void {
  view.zoomBy(steps);
  dirty = true;
}

async function copyLink(): Promise<void> {
  const link = new URL(sceneToHash(scene), location.href).href;
  try {
    await navigator.clipboard.writeText(link);
    shareButton.textContent = 'Copied';
    setTimeout(() => { shareButton.textContent = 'Copy link'; }, 1500);
  } catch {
    history.replaceState(null, '', sceneToHash(scene));
    say('Could not copy. The link is in the address bar.');
  }
}

const placeholder = new Option('Choose a figure', '');
placeholder.disabled = true;
placeholder.hidden = true;
patternSelect.append(placeholder, ...PATTERNS.map((p) => new Option(p.name, p.id)));

playButton.addEventListener('click', togglePlaying);
$('step').addEventListener('click', stepOnce);
$('restart').addEventListener('click', () => restart(true));
$('random').addEventListener('click', randomize);
$('zoom-in').addEventListener('click', () => zoom(1));
$('zoom-out').addEventListener('click', () => zoom(-1));
shareButton.addEventListener('click', copyLink);
speedInput.addEventListener('input', () => { nextStepAt = Math.min(nextStepAt, performance.now() + 1000 / SPEEDS[speedInput.valueAsNumber]); });
wrapInput.addEventListener('change', () => load({ ...scene, wrap: wrapInput.checked }));
patternSelect.addEventListener('change', () => {
  const pattern = PATTERNS.find((p) => p.id === patternSelect.value);
  if (pattern) load(patternScene(pattern));
});
$('text-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = cleanText(textInput.value || textInput.placeholder);
  if (text) load({ start: { kind: 'text', text }, wrap: false });
  else say('Use English or Russian letters and digits.');
});

// The same keys as in the Windows version. Controls that have the focus keep their own keys.
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat && event.code !== 'KeyN') return;
  const target = event.target as HTMLElement;
  if (target.closest('input:not([type=range], [type=checkbox]), select')) return;
  if (event.code === 'Space') {
    if (target.closest('button, input, a')) return;
    event.preventDefault();
    togglePlaying();
  } else if (event.code === 'KeyN') stepOnce();
  else if (event.code === 'KeyR') randomize();
});

addEventListener('hashchange', () => {
  const linked = sceneFromHash(location.hash);
  if (linked) load(linked);
});
new ResizeObserver(() => { dirty = true; }).observe($('field'));

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
load(sceneFromHash(location.hash) ?? DEFAULT_SCENE, { play: !calm, updateLink: false });
requestAnimationFrame(frame);
