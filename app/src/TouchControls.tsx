import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { TouchControlsProps } from './TouchControlsProps.js';
import { pressHandlers } from './ui/pressHandlers.js';

const STICK_RADIUS = 46;

const TAP_MOVE = 10;
const TAP_TIME = 350;

export function TouchControls({ input, batting, boost, leaps, driving, headlights, throwing, picking, pitching, running, steal, shoot }: TouchControlsProps) {
  const stick = useRef<HTMLDivElement>(null);
  const stickPointer = useRef<number | null>(null);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const tap = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprint, setSprint] = useState(input.touchSprint);
  const [crouch, setCrouch] = useState(input.touchCrouch);
  const [boosting, setBoosting] = useState(false);

  const holdBoost = (held: boolean) => {
    input.touchBoost = held;
    setBoosting(held);
  };

  useEffect(() => {
    if (boost) return;
    input.touchBoost = false;
    setBoosting(false);
  }, [boost, input]);

  useEffect(() => {
    if (!driving) input.touchBrake = false;
  }, [driving, input]);

  const steer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = stick.current?.getBoundingClientRect();
    if (!rect) return;
    let x = event.clientX - (rect.left + rect.width / 2);
    let y = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(x, y);
    if (length > STICK_RADIUS) {
      x = (x / length) * STICK_RADIUS;
      y = (y / length) * STICK_RADIUS;
    }
    setKnob({ x, y });
    input.setTouchMove(x / STICK_RADIUS, -y / STICK_RADIUS);
  };

  const startSteer = (event: PointerEvent<HTMLDivElement>) => {
    if (stickPointer.current !== null) return;
    stickPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    steer(event);
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== stickPointer.current) return;
    stickPointer.current = null;
    setKnob({ x: 0, y: 0 });
    input.setTouchMove(0, 0);
  };

  const startLook = (event: PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    lookPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    tap.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
  };

  const endLook = (event: PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current?.id === event.pointerId) lookPointer.current = null;
    const start = tap.current;
    if (start?.id !== event.pointerId) return;
    tap.current = null;
    const still = Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_MOVE && event.timeStamp - start.at < TAP_TIME;
    if (!picking || !still || event.type !== 'pointerup') return;
    const rect = event.currentTarget.getBoundingClientRect();
    input.pressPick(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
  };

  const toggleSprint = () => {
    input.touchSprint = !input.touchSprint;
    setSprint(input.touchSprint);
  };

  const toggleCrouch = () => {
    input.touchCrouch = !input.touchCrouch;
    setCrouch(input.touchCrouch);
  };

  const moveLook = (event: PointerEvent<HTMLDivElement>) => {
    const last = lookPointer.current;
    if (!last || last.id !== event.pointerId) return;
    input.addLook((event.clientX - last.x) * 1.6, (event.clientY - last.y) * 1.6);
    lookPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  return (
    <>
      <div
        style={{ position: 'absolute', inset: 0 }}
        onPointerDown={startLook}
        onPointerMove={moveLook}
        onPointerUp={endLook}
        onPointerCancel={endLook}
      />
      <div
        ref={stick}
        className="touch-stick"
        onPointerDown={startSteer}
        onPointerMove={(event) => {
          if (event.pointerId === stickPointer.current) steer(event);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="touch-stick__knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="touch-buttons">
        {batting && (
          <button
            type="button"
            className="touch-button touch-button--swing"
            onPointerDown={() => (input.touchSwing = true)}
            onPointerUp={() => (input.touchSwing = false)}
            onPointerCancel={() => (input.touchSwing = false)}
          >
            Swing
          </button>
        )}
        {pitching && (
          <button
            type="button"
            className="touch-button touch-button--swing"
            onPointerDown={() => (input.touchSwing = true)}
            onPointerUp={() => (input.touchSwing = false)}
            onPointerCancel={() => (input.touchSwing = false)}
          >
            Pitch
          </button>
        )}
        {throwing && !picking && (
          <button
            type="button"
            className="touch-button touch-button--swing"
            onPointerDown={() => (input.touchSwing = true)}
            onPointerUp={() => (input.touchSwing = false)}
            onPointerCancel={() => (input.touchSwing = false)}
          >
            Throw
          </button>
        )}
        {running && (
          <>
            <button type="button" className="touch-button touch-button--swing" {...pressHandlers(() => input.pressRun(1))}>
              Advance
            </button>
            <button type="button" className="touch-button" {...pressHandlers(() => input.pressRun(-1))}>
              Back
            </button>
          </>
        )}
        {boost ? (
          <button
            type="button"
            key="boost"
            className={`touch-button touch-button--boost${boosting ? ' touch-button--active' : ''}`}
            onPointerDown={() => holdBoost(true)}
            onPointerUp={() => holdBoost(false)}
            onPointerCancel={() => holdBoost(false)}
          >
            Boost
          </button>
        ) : (
          <button
            type="button"
            key="run"
            className={`touch-button${sprint ? ' touch-button--active' : ''}`}
            {...pressHandlers(toggleSprint)}
          >
            Run
          </button>
        )}
        <button
          type="button"
          className={`touch-button${crouch ? ' touch-button--active' : ''}`}
          {...pressHandlers(toggleCrouch)}
        >
          Crouch
        </button>
        <button type="button" className="touch-button" {...pressHandlers(() => input.pressInteract())}>
          Use
        </button>
        {steal && (
          <button type="button" className="touch-button" {...pressHandlers(() => input.pressSteal())}>
            Steal
          </button>
        )}
        {shoot && (
          <button type="button" className="touch-button touch-button--swing" {...pressHandlers(() => input.pressShot())}>
            Shoot
          </button>
        )}
        {leaps && (
          <>
            <button type="button" className="touch-button" {...pressHandlers(() => input.pressJump())}>
              Jump
            </button>
            <button type="button" className="touch-button" {...pressHandlers(() => input.pressDive())}>
              Dive
            </button>
          </>
        )}
        {driving && (
          <button
            type="button"
            className="touch-button"
            onPointerDown={() => (input.touchBrake = true)}
            onPointerUp={() => (input.touchBrake = false)}
            onPointerCancel={() => (input.touchBrake = false)}
          >
            Brake
          </button>
        )}
        {driving && (
          <button type="button" className={`touch-button${headlights ? ' touch-button--active' : ''}`} {...pressHandlers(() => input.pressHeadlights())}>
            Lights
          </button>
        )}
      </div>
    </>
  );
}
