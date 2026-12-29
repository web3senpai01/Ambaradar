"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const SWEEP_MS = 6400;
const PING_MS = 1100;

type TargetKind = "usdc" | "usdt" | "x" | "token" | "bounty" | "grant";
type TargetAction = "paid" | "verified" | "tokens";

type RadarTarget = {
  id: string;
  kind: TargetKind;
  angle: number;
  radius: number;
  name: string;
  label: string;
  action: TargetAction;
};

const TARGETS: RadarTarget[] = [
  { id: "usdc", kind: "usdc", angle: 34, radius: 0.7, name: "USDC", label: "USDC · $2.5K", action: "paid" },
  { id: "usdt", kind: "usdt", angle: 98, radius: 0.58, name: "USDT", label: "USDT", action: "paid" },
  { id: "x", kind: "x", angle: 158, radius: 0.74, name: "Verified X", label: "Verified X", action: "verified" },
  { id: "token", kind: "token", angle: 214, radius: 0.5, name: "Token Pool", label: "Token Pool", action: "tokens" },
  { id: "bounty", kind: "bounty", angle: 266, radius: 0.72, name: "Bounties", label: "Bounties · $50–$500", action: "paid" },
  { id: "grant", kind: "grant", angle: 318, radius: 0.64, name: "Grants", label: "Grants · $10K+", action: "paid" },
];

function polar(angle: number, radius: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return {
    left: `${50 + Math.cos(rad) * radius * 42}%`,
    top: `${50 + Math.sin(rad) * radius * 42}%`,
  };
}

function crossed(prev: number, next: number, target: number) {
  if (next >= prev) return target > prev && target <= next;
  return target > prev || target <= next;
}

function TargetGlyph({ kind }: { kind: TargetKind }) {
  if (kind === "usdc") {
    return (
      <span className="radar-glyph radar-glyph-usdc" aria-hidden="true">
        $
      </span>
    );
  }
  if (kind === "usdt") {
    return (
      <span className="radar-glyph radar-glyph-usdt" aria-hidden="true">
        ₮
      </span>
    );
  }
  if (kind === "x") {
    return (
      <span className="radar-glyph radar-glyph-x" aria-hidden="true">
        𝕏
      </span>
    );
  }
  if (kind === "token") {
    return <span className="radar-glyph radar-glyph-token" aria-hidden="true" />;
  }
  if (kind === "bounty") {
    return (
      <span className="radar-glyph radar-glyph-bounty" aria-hidden="true">
        ✦
      </span>
    );
  }
  return <span className="radar-glyph radar-glyph-grant" aria-hidden="true" />;
}

export function HeroRadar({
  liveCount,
  onPaidClick,
  onDirectoryClick,
}: {
  liveCount: number;
  onPaidClick: () => void;
  onDirectoryClick: (signal: "verified" | "tokens") => void;
}) {
  const beamRef = useRef<HTMLDivElement>(null);
  const pingAt = useRef<Record<string, number>>({});
  const sweepRef = useRef(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [reduced, setReduced] = useState(false);

  const targets = useMemo(() => TARGETS, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduced) {
      if (beamRef.current) beamRef.current.style.transform = "rotate(28deg)";
      return;
    }

    let frame = 0;
    const started = performance.now();
    let pausedAt = 0;
    let pausedTotal = 0;
    const tick = (now: number) => {
      if (document.documentElement.dataset.menuOpen === "true") {
        if (!pausedAt) pausedAt = now;
        frame = 0;
        return;
      }
      if (pausedAt) {
        pausedTotal += now - pausedAt;
        pausedAt = 0;
      }
      const sweep = ((now - started - pausedTotal) / SWEEP_MS) * 360 % 360;
      const prev = sweepRef.current;
      sweepRef.current = sweep;
      if (beamRef.current) {
        beamRef.current.style.transform = `rotate(${sweep}deg)`;
      }

      let newest: string | null = null;
      for (const target of targets) {
        if (crossed(prev, sweep, target.angle)) {
          pingAt.current[target.id] = now;
          newest = target.id;
        }
        const node = document.getElementById(`radar-target-${target.id}`);
        if (!node) continue;
        const age = now - (pingAt.current[target.id] ?? -Infinity);
        const lit = age >= 0 && age < PING_MS;
        const strength = lit ? 1 - age / PING_MS : 0;
        node.style.setProperty("--ping", strength.toFixed(3));
        node.dataset.lit = lit ? "true" : "false";
      }
      if (newest) {
        setActiveId(newest);
        window.setTimeout(() => {
          setActiveId((current) => (current === newest ? null : current));
        }, PING_MS);
      }
      frame = window.requestAnimationFrame(tick);
    };

    const resume = () => {
      if (document.documentElement.dataset.menuOpen === "true" || frame) return;
      frame = window.requestAnimationFrame(tick);
    };
    const observer = new MutationObserver(resume);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-menu-open"],
    });

    frame = window.requestAnimationFrame(tick);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [reduced, targets]);

  const readoutId = hoveredId ?? activeId;
  const readout = targets.find((target) => target.id === readoutId);

  return (
    <div className="hero-radar-widget">
      <div className="hero-radar-scope">
        <svg className="hero-radar-face" viewBox="0 0 320 320" aria-hidden="true">
          <defs>
            <radialGradient id="radarFaceGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10E86B" stopOpacity="0.16" />
              <stop offset="70%" stopColor="#0b1210" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#07090b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="radarBeam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10E86B" stopOpacity="0" />
              <stop offset="100%" stopColor="#10E86B" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <circle cx="160" cy="160" r="148" fill="url(#radarFaceGlow)" />
          {[46, 78, 110, 138].map((radius) => (
            <circle
              key={radius}
              cx="160"
              cy="160"
              r={radius}
              fill="none"
              stroke="#8fb9a4"
              strokeOpacity="0.18"
            />
          ))}
          <path d="M160 22 V298 M22 160 H298" stroke="#8fb9a4" strokeOpacity="0.16" />
          {Array.from({ length: 36 }, (_, index) => {
            const angle = index * 10;
            const rad = ((angle - 90) * Math.PI) / 180;
            const outer = 142;
            const inner = index % 3 === 0 ? 132 : 137;
            const round = (value: number) => Math.round(value * 100) / 100;
            return (
              <line
                key={angle}
                x1={round(160 + Math.cos(rad) * inner)}
                y1={round(160 + Math.sin(rad) * inner)}
                x2={round(160 + Math.cos(rad) * outer)}
                y2={round(160 + Math.sin(rad) * outer)}
                stroke="#9ecbb4"
                strokeOpacity={index % 3 === 0 ? 0.38 : 0.18}
              />
            );
          })}
        </svg>

        <div ref={beamRef} className="hero-radar-beam" aria-hidden="true">
          <div className="hero-radar-beam-arc" />
          <div className="hero-radar-beam-edge" />
        </div>

        <div className="hero-radar-hub" aria-hidden="true" />

        {targets.map((target) => {
          const point = polar(target.angle, target.radius);
          const showLabel = hoveredId === target.id || activeId === target.id;
          const labelSide = target.angle > 90 && target.angle < 270 ? "left" : "right";
          return (
            <button
              key={target.id}
              id={`radar-target-${target.id}`}
              type="button"
              className="radar-target"
              data-kind={target.kind}
              style={{ left: point.left, top: point.top }}
              aria-label={target.label}
              onMouseEnter={() => setHoveredId(target.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(target.id)}
              onBlur={() => setHoveredId(null)}
              onClick={() => {
                if (target.action === "paid") onPaidClick();
                else onDirectoryClick(target.action);
              }}
            >
              <span className="radar-ripple" />
              <TargetGlyph kind={target.kind} />
              {showLabel ? (
                <span className={`radar-label radar-label-${labelSide}`}>{target.label}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="hero-radar-telemetry">
        {readout
          ? `LOCK · ${readout.label}`
          : `SCANNING X & VERIFIED SOURCES · ${liveCount} LIVE · USDC / USDT / TOKENS`}
      </div>
    </div>
  );
}
