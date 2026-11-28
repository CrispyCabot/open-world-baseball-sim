import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { TouchControlsProps } from './TouchControlsProps.js';

const STICK_RADIUS = 46;

export function TouchControls({ input, batting, boost }: TouchControlsProps) {
  const stick = useRef<HTMLDivElement>(null);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprint, setSprint] = useState(false);
  const [crouch, setCrouch] = useState(false);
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

  const release = () => {
    setKnob({ x: 0, y: 0 });
    input.setTouchMove(0, 0);
  };

  const startLook = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    lookPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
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
        onPointerUp={() => (lookPointer.current = null)}
        onPointerCancel={() => (lookPointer.current = null)}
      />
      <div
        ref={stick}
        className="touch-stick"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          steer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) steer(event);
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
        {boost ? (
          <button
            type="button"
            key="boost"
            className={`touch-button touch-button--boost${boosting ? ' touch-button--active' : ''}`}
            onPointerDown={() => holdBoost(true)}
            onPointerUp={() => holdBoost(false)}
            onPointerCancel={() => holdBoost(false)}
            onPointerLeave={() => holdBoost(false)}
          >
            Boost
          </button>
        ) : (
          <button
            type="button"
            key="run"
            className={`touch-button${sprint ? ' touch-button--active' : ''}`}
            onClick={() => {
              input.touchSprint = !sprint;
              setSprint(!sprint);
            }}
          >
            Run
          </button>
        )}
        <button
          type="button"
          className={`touch-button${crouch ? ' touch-button--active' : ''}`}
          onClick={() => {
            input.touchCrouch = !crouch;
            setCrouch(!crouch);
          }}
        >
          Crouch
        </button>
        <button type="button" className="touch-button" onPointerDown={() => input.pressInteract()}>
          Use
        </button>
        <button
          type="button"
          className="touch-button"
          onPointerDown={() => {
            input.pressJump();
            input.touchBrake = true;
          }}
          onPointerUp={() => (input.touchBrake = false)}
          onPointerCancel={() => (input.touchBrake = false)}
        >
          Jump
        </button>
      </div>
    </>
  );
}
