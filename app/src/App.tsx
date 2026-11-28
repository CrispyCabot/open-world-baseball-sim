import { useEffect, useRef, useState } from 'react';
import './App.css';
import type { BallparkHud } from './game/ballpark/BallparkHud.js';
import { Game } from './game/Game.js';
import { TouchControls } from './TouchControls.js';

const KEYS: [string, string][] = [
  ['W A S D', 'Walk, or drive and steer'],
  ['Mouse', 'Look around'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump, or handbrake and drift when driving'],
  ['C', 'Crouch (hold)'],
  ['E', 'Get in or out, pick up or set down the bat, read the board'],
  ['Left click', 'Hold to load a swing, let go to swing'],
  ['1', 'Pick an option on the board'],
  ['Wheel', 'Zoom the camera'],
  ['M', 'Minimap on or off'],
  ['N', 'Day or night'],
  ['Esc', 'Pause'],
];

const touchDevice = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export function App() {
  const container = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [playing, setPlaying] = useState(false);
  const [night, setNight] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [park, setPark] = useState<BallparkHud | null>(null);
  const [call, setCall] = useState('');
  const [homeRun, setHomeRun] = useState<number | null>(null);
  const [mapOn, setMapOn] = useState(true);
  const map = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const instance = new Game(element);
    instance.input.onToggleNight = () => {
      instance.setNight(!instance.night);
      setNight(instance.night);
    };
    instance.input.onToggleMap = () => setMapOn((on) => !on);
    instance.onPrompt = setPrompt;
    instance.onBallpark = setPark;
    instance.start();
    setGame(instance);

    const onLockChange = () => setPlaying(document.pointerLockElement === instance.canvas);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      document.removeEventListener('pointerlockchange', onLockChange);
      if (document.pointerLockElement === instance.canvas) document.exitPointerLock();
      instance.dispose();
    };
  }, []);

  useEffect(() => {
    game?.setMinimap(playing && mapOn ? map.current : null);
  }, [game, playing, mapOn]);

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

  const play = () => {
    if (touchDevice) setPlaying(true);
    else game?.canvas.requestPointerLock()?.catch(() => undefined);
  };

  const toggleNight = () => {
    game?.input.onToggleNight();
  };

  return (
    <div className="game" ref={container}>
      {game && touchDevice && playing && <TouchControls input={game.input} batting={park?.batting ?? false} />}
      {playing && prompt && !park?.board && (
        <div className="game__prompt">{touchDevice ? prompt.replace(/^E\s+/, '').replace('left click', 'Swing') : prompt}</div>
      )}
      {playing && park?.batting && park.power >= 0 && (
        <div className="game__meter">
          <div className="game__meter-fill" style={{ width: `${Math.round(park.power * 100)}%` }} />
        </div>
      )}
      {playing && call && <div className="game__call">{call}</div>}
      {playing && homeRun !== null && (
        <div className="game__homerun">
          <strong>HOME RUN!</strong>
          <span>{homeRun} ft</span>
        </div>
      )}
      {playing && park?.board && game && (
        <div className="game__board">
          <h2>Ballpark board</h2>
          <button type="button" className="game__option" onClick={() => game.chooseBoard(1)}>
            <kbd>1</kbd>
            {park.practicing ? 'Stop batting practice' : 'Batting practice'}
          </button>
          <p>{touchDevice ? 'Tap Use to close.' : 'Press E to close.'}</p>
        </div>
      )}
      {playing && mapOn && <canvas className="game__map" ref={map} aria-label="Minimap" />}
      <div className="game__hud">
        <span className="game__spacer" />
        <button type="button" className="game__chip" onClick={() => setMapOn((on) => !on)}>
          {mapOn ? 'Hide map' : 'Map'}
        </button>
        <button type="button" className="game__chip" onClick={toggleNight}>
          {night ? 'Day' : 'Night'}
        </button>
      </div>
      {!playing && (
        <div className="game__panel">
          <div className="game__card">
            <h1>Open World Baseball Sim</h1>
            <p>
              Explore the city on foot, or walk up to any parked car, truck or bus and drive it away. Hold the handbrake
              in a turn to drift. Traffic stops when you get in its way. The ballpark fills the blocks just south of the
              park: grab the bat, read the board and take batting practice.
            </p>
            {!touchDevice && (
              <dl className="game__keys">
                {KEYS.map(([key, action]) => (
                  <div key={key} style={{ display: 'contents' }}>
                    <dt>{key}</dt>
                    <dd>{action}</dd>
                  </div>
                ))}
              </dl>
            )}
            {touchDevice && <p>Drag the left pad to walk or drive and anywhere else to look around. Tap Use beside a vehicle to get in.</p>}
            <button type="button" className="game__play" onClick={play} disabled={!game}>
              {game ? 'Play' : 'Loading'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
