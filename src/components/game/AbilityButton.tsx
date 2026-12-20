import { Sword, Swords } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { AimGesture, AIM_DEAD_ZONE } from "@/game/input/mobileAim";
import type { AbilityKey } from "@/game/core/types";

type Props = {
  label: string;
  ability: AbilityKey;
  cooldown: number;
  maxCooldown: number;
  charge?: number;
  aimable?: boolean;
  onAim?: (v: { x: number; y: number }) => void;
  onAimStart?: (ability: AbilityKey) => boolean;
  onTapAim?: (ability: AbilityKey) => void;
  onCancelCheck?: (point: { x: number; y: number }) => boolean;
  onAimEnd?: () => void;
  onCast: (ability: AbilityKey) => void;
  big?: boolean;
};

export function AbilityButton({
  label,
  ability,
  cooldown,
  maxCooldown,
  charge,
  aimable = true,
  onAim,
  onAimStart,
  onAimEnd,
  onTapAim,
  onCancelCheck,
  onCast,
  big,
}: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const gesture = useRef(new AimGesture());
  const [drag, setDrag] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const ready = cooldown <= 0 && (charge === undefined || charge >= 1);
  const pct = maxCooldown > 0 ? cooldown / maxCooldown : 0;
  const endCallback = useRef(onAimEnd);
  endCallback.current = onAimEnd;

  useEffect(() => {
    const abort = () => {
      gesture.current = new AimGesture();
      setDrag(false);
      setCancelled(false);
      endCallback.current?.();
    };
    const hide = () => { if (document.hidden) abort(); };
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  const move = (e: RPointerEvent<HTMLButtonElement>) => {
    const point = { x: e.clientX, y: e.clientY };
    const delta = gesture.current.move(e.pointerId, point);
    if (!delta) return false;
    const cancel = aimable && !!onCancelCheck?.(point);
    setCancelled(cancel);
    const length = Math.hypot(delta.x, delta.y);
    const scale = length > 34 ? 34 / length : 1;
    setKnob({ x: delta.x * scale, y: delta.y * scale });
    if (aimable && length >= AIM_DEAD_ZONE && !cancel) onAim?.(delta);
    return cancel;
  };

  const end = (e: RPointerEvent<HTMLButtonElement>, forcedCancel = false) => {
    if (!gesture.current.owns(e.pointerId)) return;
    const cancel = forcedCancel || move(e);
    const mode = gesture.current.finish(e.pointerId, cancel, ready);
    if (mode === "tap") onTapAim?.(ability);
    if (mode) onCast(ability);
    setDrag(false);
    setCancelled(false);
    setKnob({ x: 0, y: 0 });
    onAimEnd?.();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={`Ability ${label}`}
      title={{ basic: "Sword slash — close-range sweep", q: "Cleave — heavy directed sword strike", w: "Dash — evade or close distance", e: "Shockwave", r: "Battle Rush — empowered sword combat" }[ability]}
      aria-disabled={!ready}
      data-aiming={drag}
      data-cancelled={cancelled}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0 && ready && !drag) { onTapAim?.(ability); onCast(ability); } }}
      onPointerDown={(e) => {
        if (!ready || (e.pointerType === "mouse" && e.button !== 0) || !gesture.current.start(e.pointerId, { x: e.clientX, y: e.clientY })) return;
        if (onAimStart?.(ability) === false) { gesture.current.finish(e.pointerId, true, false); return; }
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(true);
        setCancelled(false);
        setKnob({ x: 0, y: 0 });
      }}
      onPointerMove={move}
      onPointerUp={(e) => end(e)}
      onPointerCancel={(e) => end(e, true)}
      onLostPointerCapture={(e) => end(e, true)}
      className={`relative touch-none select-none rounded-full border font-black uppercase tracking-wide transition-transform shrink-0 focus-visible:outline-2 focus-visible:outline-primary ${
        big ? "size-[82px] text-xl sm:size-24" : "size-[62px] text-base sm:size-[4.5rem] sm:text-lg"
      } ${
        cancelled ? "border-destructive bg-destructive/20 text-destructive" : ready
          ? "border-primary/80 bg-[radial-gradient(circle_at_30%_25%,color-mix(in_oklab,var(--color-primary)_45%,transparent),color-mix(in_oklab,var(--color-primary)_12%,transparent))] text-primary shadow-[0_0_28px_color-mix(in_oklab,var(--color-primary)_45%,transparent),inset_0_0_18px_color-mix(in_oklab,var(--color-primary)_25%,transparent)]"
          : "border-border/40 bg-card/40 text-muted-foreground/60"
      } ${drag ? "scale-105" : ""}`}
    >
      {drag && aimable && (
        <span className={`pointer-events-none absolute -inset-4 rounded-full border-2 ${cancelled ? "border-destructive/70" : "border-primary/60"}`}>
          <span className={`absolute left-1/2 top-1/2 size-9 rounded-full border ${cancelled ? "border-destructive bg-destructive/40" : "border-primary bg-primary/30"}`} style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
        </span>
      )}
      <span
        className={`pointer-events-none absolute inset-[3px] rounded-full border ${
          ready ? "border-primary/30" : "border-border/25"
        }`}
      />
      {pct > 0 && (
        <span
          className="pointer-events-none absolute inset-0 rounded-full bg-background/80 backdrop-blur-[1px]"
          style={{ clipPath: `inset(0 0 ${(1 - pct) * 100}% 0)` }}
        />
      )}
      {charge !== undefined && charge < 1 && (
        <span
          className="pointer-events-none absolute inset-0 rounded-full bg-background/80"
          style={{ clipPath: `inset(0 0 ${charge * 100}% 0)` }}
        />
      )}
      {ready && (
        <span className="pointer-events-none absolute -inset-1 animate-pulse rounded-full border border-primary/25" />
      )}
      <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
        {(ability === "basic" || ability === "q") && (ability === "q" ? <Swords className="mb-1 size-4" aria-hidden="true" /> : <Sword className="mb-1 size-5" aria-hidden="true" />)}
        <span>{label}</span>
        {ready && <span className="mt-1 text-[8px] tracking-normal">{{ basic: "SLASH", q: "CLEAVE", w: "DASH", e: "", r: "RUSH" }[ability]}</span>}
        {cooldown > 0 && (
          <span className="mt-0.5 font-mono text-[11px] font-semibold text-foreground/80">{cooldown.toFixed(1)}</span>
        )}
        {charge !== undefined && charge < 1 && cooldown <= 0 && (
          <span className="mt-0.5 font-mono text-[11px] font-semibold text-foreground/70">
            {Math.floor(charge * 100)}%
          </span>
        )}
      </span>
    </button>
  );
}

