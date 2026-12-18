import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";

type Props = { onChange: (v: { x: number; y: number }) => void };

export function Joystick({ onChange }: Props) {
  const pointer = useRef<number | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    const abort = () => {
      pointer.current = null;
      setActive(false);
      setKnob({ x: 0, y: 0 });
      changeRef.current({ x: 0, y: 0 });
    };
    const hide = () => { if (document.hidden) abort(); };
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  const handle = (e: RPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const max = r.width / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    setKnob({ x: dx, y: dy });
    onChange({ x: dx / max, y: dy / max });
  };

  const end = (e: RPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Movement joystick"
      data-active={active}
      onPointerDown={(e) => {
        if (pointer.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
        e.preventDefault();
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        handle(e);
      }}
      onPointerMove={(e) => active && handle(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      className="relative size-[116px] sm:size-36 shrink-0 touch-none rounded-full border border-border/70 bg-card/40 backdrop-blur-sm"
    >
      <div className="absolute inset-4 rounded-full border border-border/40" />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/70 shadow-[0_0_24px_var(--color-primary)]"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
