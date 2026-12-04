import React, { useEffect, useRef, useState } from "react";
import { Utensils, Sparkles, Boxes, Coffee } from "lucide-react";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReduced(mq.matches);
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/**
 * Antigravity-inspired 60fps orbital particle vortex canvas.
 * Tracks mouse pointer smoothly across the hero container.
 */
export function ParticleVortexCanvas({ containerRef, className = "" }) {
  const canvasRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = containerRef?.current || canvas?.parentElement;
    if (!canvas || !host) return;

    const palette = [
      [255, 161, 106], // #ffa16a hero peach
      [255, 135, 81],  // #ff8751 brandmark coral
      [221, 143, 72],  // #dd8f48 warm gold
      [143, 198, 168], // #8fc6a8 luminous sage
    ];

    const mix = (t) => {
      const scaled = (((t % 1) + 1) % 1) * palette.length;
      const i0 = Math.floor(scaled) % palette.length;
      const i1 = (i0 + 1) % palette.length;
      const f = scaled - Math.floor(scaled);
      const c0 = palette[i0];
      const c1 = palette[i1];
      return `rgb(${Math.round(c0[0] + (c1[0] - c0[0]) * f)},${Math.round(
        c0[1] + (c1[1] - c0[1]) * f
      )},${Math.round(c0[2] + (c1[2] - c0[2]) * f)})`;
    };

    const dashes = Array.from({ length: 150 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      ring: 0.22 + Math.pow(Math.random(), 0.75) * 0.65,
      speed: (0.0007 + Math.random() * 0.0012) * (i % 2 === 0 ? 1 : 0.75),
      len: 4 + Math.random() * 6,
      thick: 1.4 + Math.random() * 1.1,
      wobble: Math.random() * Math.PI * 2,
    }));

    const ptr = { tx: 0.62, ty: 0.48, cx: 0.62, cy: 0.48 };
    let rafId = null;

    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ptr.tx = Math.min(0.88, Math.max(0.14, (e.clientX - r.left) / r.width));
      ptr.ty = Math.min(0.84, Math.max(0.16, (e.clientY - r.top) / r.height));
    };
    const onLeave = () => {
      ptr.tx = 0.62;
      ptr.ty = 0.48;
    };

    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    const draw = (now = 0) => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ptr.cx += (ptr.tx - ptr.cx) * 0.06;
      ptr.cy += (ptr.ty - ptr.cy) * 0.06;

      const fx = ptr.cx * w;
      const fy = ptr.cy * h;
      const baseR = Math.min(w, h) * 0.88;
      const t = now * 0.001;

      for (let i = 0; i < dashes.length; i++) {
        const p = dashes[i];
        if (!reduced) p.angle += p.speed;
        const rad = p.ring * baseR + Math.sin(t + p.wobble) * 6;
        const px = fx + Math.cos(p.angle) * rad * 1.15;
        const py = fy + Math.sin(p.angle) * rad * 0.82;
        if (px < -16 || px > w + 16 || py < -16 || py > h + 16) continue;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle + Math.PI * 0.5);
        ctx.globalAlpha = 0.35 + p.ring * 0.42;
        ctx.strokeStyle = mix((p.angle / (Math.PI * 2) + ptr.cx * 0.35) % 1);
        ctx.lineWidth = p.thick;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-p.len * 0.5, 0);
        ctx.lineTo(p.len * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now) => {
      if (reduced) return;
      draw(now);
      rafId = window.requestAnimationFrame(loop);
    };

    draw(0);
    if (!reduced) rafId = window.requestAnimationFrame(loop);

    const onResize = () => draw(performance.now());
    window.addEventListener("resize", onResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
    };
  }, [containerRef, reduced]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

/**
 * Magnetic CTA wrapper: gently pulls toward cursor on desktop fine pointers.
 */
export function MagneticWrap({ children, className = "", strength = 0.16 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const onMove = (e) => {
    if (reduced || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const dx = Math.max(-6, Math.min(6, (e.clientX - (r.left + r.width / 2)) * strength));
    const dy = Math.max(-4, Math.min(4, (e.clientY - (r.top + r.height / 2)) * strength));
    ref.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <span
      ref={ref}
      className={"magnetic-wrap " + className}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </span>
  );
}

/**
 * Mobbin-inspired inline clickable role squircle chip.
 * Cycles through real Trampo Já shift categories on click.
 */
const ROLE_ITEMS = [
  { label: "Eventos", Icon: Utensils, bg: "#fff1e6", fg: "#c44f27" },
  { label: "Serviços gerais", Icon: Sparkles, bg: "#e7f3ec", fg: "#1f6848" },
  { label: "Logística", Icon: Boxes, bg: "#f1edf9", fg: "#5e468a" },
  { label: "Atendimento", Icon: Coffee, bg: "#eaf2fb", fg: "#23548c" },
];

export function InteractiveRoleSquircle({ initialIndex = 0, onSelectRole }) {
  const [idx, setIdx] = useState(initialIndex % ROLE_ITEMS.length);
  const item = ROLE_ITEMS[idx];
  const Icon = item.Icon;

  const handleClick = () => {
    const next = (idx + 1) % ROLE_ITEMS.length;
    setIdx(next);
    if (onSelectRole) onSelectRole(ROLE_ITEMS[next].label);
  };

  return (
    <button
      type="button"
      className="role-squircle"
      style={{ backgroundColor: item.bg, color: item.fg }}
      onClick={handleClick}
      title={`Área: ${item.label} (clique para alternar)`}
      aria-label={`Alternar área: ${item.label}`}
    >
      <Icon size={20} strokeWidth={2.1} />
    </button>
  );
}

/**
 * Antigravity/Mobbin-inspired kinetic footer wordmark.
 * Letters levitate and tilt smoothly based on horizontal cursor distance.
 */
export function KineticWordmark({ text = "trampojá." }) {
  const wrapRef = useRef(null);
  const reduced = useReducedMotion();
  const chars = text.split("");

  const onMove = (e) => {
    if (reduced || !wrapRef.current) return;
    const spans = wrapRef.current.querySelectorAll(".kw-char");
    spans.forEach((span, idx) => {
      const r = span.getBoundingClientRect();
      const center = r.left + r.width * 0.5;
      const dist = Math.abs(e.clientX - center);
      const influence = Math.max(0, 1 - dist / 150);
      const baseLift = idx >= chars.length - 3 ? -8 : 0;
      const lift = baseLift - influence * 20;
      const tilt = (e.clientX < center ? 1 : -1) * influence * 4.5;
      span.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
    });
  };

  const onLeave = () => {
    if (!wrapRef.current) return;
    const spans = wrapRef.current.querySelectorAll(".kw-char");
    spans.forEach((span, idx) => {
      const baseLift = idx >= chars.length - 3 ? -8 : 0;
      span.style.transform = `translate3d(0, ${baseLift}px, 0) rotate(0deg)`;
    });
  };

  return (
    <div
      ref={wrapRef}
      className="kinetic-wordmark"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-hidden="true"
    >
      {chars.map((ch, idx) => (
        <span
          key={idx}
          className={"kw-char" + (idx === chars.length - 1 ? " is-accent" : "")}
          style={{
            transform: `translate3d(0, ${idx >= chars.length - 3 ? -8 : 0}px, 0)`,
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}
