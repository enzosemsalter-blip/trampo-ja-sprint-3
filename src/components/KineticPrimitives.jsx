import React, { useEffect, useRef, useState } from "react";
import { Utensils, Sparkles, Boxes, Coffee, Check } from "lucide-react";

export function useReducedMotion() {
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
 * Lightweight global toast event bus so any page/card can emit tactile feedback.
 */
const toastListeners = new Set();
export function emitToast(message) {
  toastListeners.forEach((fn) => fn(message));
}

export function ToastHost() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const handler = (message) => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-2), { id, message }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 2400);
    };
    toastListeners.add(handler);
    return () => toastListeners.delete(handler);
  }, []);

  if (!items.length) return null;
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className="toast-pill">
          <span className="toast-check" aria-hidden="true">
            <Check size={13} strokeWidth={2.6} />
          </span>
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Ambient spring-damped cursor halo for fine pointers (desktop only).
 * Mutates DOM refs directly inside rAF for zero React re-renders.
 */
export function CursorField() {
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const labelRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const fine = window.matchMedia?.("(pointer: fine) and (hover: hover)");
    if (!fine?.matches) return;

    const ring = ringRef.current;
    const dot = dotRef.current;
    const label = labelRef.current;
    if (!ring || !dot || !label) return;

    const state = {
      tx: -100,
      ty: -100,
      rx: -100,
      ry: -100,
      visible: false,
      mode: "default",
      text: "",
      pressed: false,
    };
    let raf = 0;

    const applyMode = (mode, text) => {
      if (state.mode === mode && state.text === text) return;
      state.mode = mode;
      state.text = text;
      ring.dataset.mode = mode;
      dot.dataset.mode = mode;
      label.textContent = text;
    };

    const tick = () => {
      raf = 0;
      const dx = state.tx - state.rx;
      const dy = state.ty - state.ry;
      state.rx += dx * 0.18;
      state.ry += dy * 0.18;
      const scale = state.pressed ? 0.86 : 1;
      ring.style.transform = `translate3d(${state.rx.toFixed(1)}px, ${state.ry.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
      dot.style.transform = `translate3d(${state.tx.toFixed(1)}px, ${state.ty.toFixed(1)}px, 0) translate(-50%, -50%)`;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (!raf) raf = window.requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      state.tx = e.clientX;
      state.ty = e.clientY;
      if (!state.visible) {
        state.visible = true;
        state.rx = e.clientX;
        state.ry = e.clientY;
        ring.style.opacity = "1";
        dot.style.opacity = "1";
      }
      const target = e.target instanceof Element ? e.target : null;
      const custom = target?.closest("[data-cursor]");
      if (custom) {
        const mode = custom.getAttribute("data-cursor") || "interactive";
        const text = custom.getAttribute("data-cursor-label") || "";
        applyMode(mode, text);
      } else if (target?.closest("input, textarea, select")) {
        applyMode("input", "");
      } else if (target?.closest("a, button, [role='button'], summary")) {
        applyMode("interactive", "");
      } else {
        applyMode("default", "");
      }
      wake();
    };

    const onLeave = () => {
      state.visible = false;
      ring.style.opacity = "0";
      dot.style.opacity = "0";
    };

    const onDown = () => {
      state.pressed = true;
      wake();
    };

    const onUp = () => {
      state.pressed = false;
      wake();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [reduced]);

  if (reduced) return null;
  return (
    <>
      <div ref={ringRef} className="cursor-ring" aria-hidden="true">
        <span ref={labelRef} className="cursor-label" />
      </div>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
    </>
  );
}

/**
 * GPU-accelerated top reading progress rail.
 */
export function ScrollProgressRail() {
  const barRef = useRef(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 40 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
      bar.style.opacity = ratio > 0.008 ? "1" : "0";
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="scroll-rail" aria-hidden="true">
      <div ref={barRef} className="scroll-rail__bar" />
    </div>
  );
}

/**
 * Antigravity-inspired 60fps orbital particle vortex canvas with velocity streaks,
 * cursor gravity well, click ripple shockwaves, and offscreen auto-pause.
 */
export function ParticleVortexCanvas({ containerRef, className = "", density = 175 }) {
  const canvasRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = containerRef?.current || canvas?.parentElement;
    if (!canvas || !host) return;

    const palette = [
      [255, 161, 106], // #ffa16a hero peach
      [255, 135, 81],  // #ff8751 brandmark coral
      [244, 185, 108], // #f4b96c warm amber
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
        c0[1] + (c1[1] - c0[1]) * f,
      )},${Math.round(c0[2] + (c1[2] - c0[2]) * f)})`;
    };

    const dashes = Array.from({ length: density }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      ring: 0.18 + Math.pow(Math.random(), 0.72) * 0.7,
      speed: (0.00075 + Math.random() * 0.0013) * (i % 2 === 0 ? 1 : 0.72),
      len: 4 + Math.random() * 6.5,
      thick: 1.35 + Math.random() * 1.15,
      wobble: Math.random() * Math.PI * 2,
      kick: 0,
    }));

    const ptr = { tx: 0.64, ty: 0.48, cx: 0.64, cy: 0.48, vx: 0, vy: 0, speed: 0 };
    const ripples = [];
    let rafId = 0;
    let visible = true;

    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = Math.min(0.9, Math.max(0.1, (e.clientX - r.left) / r.width));
      const ny = Math.min(0.88, Math.max(0.12, (e.clientY - r.top) / r.height));
      ptr.vx = nx - ptr.tx;
      ptr.vy = ny - ptr.ty;
      ptr.speed = Math.min(1, Math.hypot(ptr.vx, ptr.vy) * 14);
      ptr.tx = nx;
      ptr.ty = ny;
    };

    const onLeave = () => {
      ptr.tx = 0.64;
      ptr.ty = 0.48;
      ptr.speed = 0;
    };

    const onClick = (e) => {
      if (reduced) return;
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ripples.push({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
        radius: 12,
        alpha: 0.42,
      });
      for (let i = 0; i < dashes.length; i++) {
        dashes[i].kick = Math.min(26, dashes[i].kick + 10 + Math.random() * 14);
      }
    };

    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onClick, { passive: true });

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

      ptr.cx += (ptr.tx - ptr.cx) * 0.065;
      ptr.cy += (ptr.ty - ptr.cy) * 0.065;
      ptr.speed *= 0.92;

      const fx = ptr.cx * w;
      const fy = ptr.cy * h;
      const baseR = Math.min(w, h) * 0.9;
      const t = now * 0.001;

      // Subtle warm glow centered on orbital focal point
      const glow = ctx.createRadialGradient(fx, fy, 8, fx, fy, baseR * 0.52);
      glow.addColorStop(0, "rgba(255, 161, 106, 0.14)");
      glow.addColorStop(0.55, "rgba(143, 198, 168, 0.05)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Expand and fade click shockwave ripples
      for (let r = ripples.length - 1; r >= 0; r--) {
        const rp = ripples[r];
        rp.radius += 7.5;
        rp.alpha *= 0.93;
        if (rp.alpha < 0.015) {
          ripples.splice(r, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(255, 174, 122, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < dashes.length; i++) {
        const p = dashes[i];
        if (!reduced) {
          p.angle += p.speed * (1 + ptr.speed * 1.4);
          p.kick *= 0.92;
        }
        const rad = p.ring * baseR + Math.sin(t + p.wobble) * 6 + p.kick;
        const px = fx + Math.cos(p.angle) * rad * 1.18;
        const py = fy + Math.sin(p.angle) * rad * 0.82;
        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;

        const stretch = 1 + ptr.speed * 0.9 + p.kick * 0.03;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle + Math.PI * 0.5);
        ctx.globalAlpha = Math.min(0.88, 0.28 + p.ring * 0.45 + p.kick * 0.01);
        ctx.strokeStyle = mix((p.angle / (Math.PI * 2) + ptr.cx * 0.38) % 1);
        ctx.lineWidth = p.thick;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-p.len * 0.5 * stretch, 0);
        ctx.lineTo(p.len * 0.5 * stretch, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now) => {
      rafId = 0;
      if (reduced || !visible) return;
      draw(now);
      rafId = window.requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible && !reduced && !rafId) {
          rafId = window.requestAnimationFrame(loop);
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(host);

    draw(0);
    if (!reduced) rafId = window.requestAnimationFrame(loop);

    const onResize = () => draw(performance.now());
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onClick);
      window.removeEventListener("resize", onResize);
    };
  }, [containerRef, reduced, density]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

/**
 * Tactile 3D micro-tilt surface with dynamic cursor specular sheen.
 * Mutates DOM style directly (zero React re-renders on pointermove).
 */
export function TiltSurface({
  children,
  className = "",
  maxTilt = 3.2,
  as: Tag = "div",
  ...rest
}) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const onMove = (e) => {
    if (reduced || !ref.current || e.pointerType !== "mouse") return;
    const r = ref.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    ref.current.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    ref.current.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -3px, 0)`;
  };

  const onLeave = () => {
    if (!ref.current) return;
    ref.current.style.transform = "";
  };

  return (
    <Tag
      ref={ref}
      className={"tilt-surface" + (className ? " " + className : "")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/**
 * Magnetic CTA wrapper: gently pulls toward cursor on desktop fine pointers.
 */
export function MagneticWrap({ children, className = "", strength = 0.18 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const onMove = (e) => {
    if (reduced || !ref.current || e.pointerType !== "mouse") return;
    const r = ref.current.getBoundingClientRect();
    const dx = Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * strength));
    const dy = Math.max(-5, Math.min(5, (e.clientY - (r.top + r.height / 2)) * strength));
    ref.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <span
      ref={ref}
      className={"magnetic-wrap" + (className ? " " + className : "")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </span>
  );
}

/**
 * Smooth easeOutExpo animated counter for real numeric telemetry & KPIs.
 */
export function AnimatedCounter({ value = 0, format = (n) => String(Math.round(n)), duration = 680 }) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (reduced || duration <= 0) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }
    const startVal = prevRef.current;
    const delta = value - startVal;
    if (delta === 0) return;

    let raf = 0;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplay(startVal + delta * eased);
      if (t < 1) {
        raf = window.requestAnimationFrame(step);
      } else {
        prevRef.current = value;
      }
    };
    raf = window.requestAnimationFrame(step);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      prevRef.current = value;
    };
  }, [value, duration, reduced]);

  return <>{format(display)}</>;
}

/**
 * Smooth one-shot scroll reveal wrapper using IntersectionObserver.
 */
export function RevealOnScroll({ children, className = "", delay = 0 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced);

  useEffect(() => {
    if (reduced) {
      setShown(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <div
      ref={ref}
      className={"reveal-block" + (shown ? " is-shown" : "") + (className ? " " + className : "")}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Mobbin-inspired inline clickable role squircle chip.
 * Cycles through real Trampo Já shift categories on click with spring pop feedback.
 */
const ROLE_ITEMS = [
  { label: "Eventos", Icon: Utensils, bg: "#fff1e6", fg: "#c44f27" },
  { label: "Serviços gerais", Icon: Sparkles, bg: "#e7f3ec", fg: "#1f6848" },
  { label: "Logística", Icon: Boxes, bg: "#f1edf9", fg: "#5e468a" },
  { label: "Atendimento", Icon: Coffee, bg: "#eaf2fb", fg: "#23548c" },
];

export function InteractiveRoleSquircle({ initialIndex = 0, onSelectRole }) {
  const [idx, setIdx] = useState(initialIndex % ROLE_ITEMS.length);
  const [pulse, setPulse] = useState(false);
  const item = ROLE_ITEMS[idx];
  const Icon = item.Icon;

  const handleClick = () => {
    const next = (idx + 1) % ROLE_ITEMS.length;
    setIdx(next);
    setPulse(true);
    window.setTimeout(() => setPulse(false), 320);
    if (onSelectRole) onSelectRole(ROLE_ITEMS[next].label);
  };

  return (
    <button
      type="button"
      className={"role-squircle" + (pulse ? " is-pop" : "")}
      style={{ backgroundColor: item.bg, color: item.fg }}
      onClick={handleClick}
      title={`Área: ${item.label} (clique para alternar)`}
      aria-label={`Alternar área: ${item.label}`}
      data-cursor="interactive"
    >
      <Icon size={20} strokeWidth={2.15} />
    </button>
  );
}

/**
 * Antigravity/Mobbin-inspired kinetic footer wordmark.
 * Letters levitate, tilt, and bloom warmly based on horizontal cursor distance.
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
      const influence = Math.max(0, 1 - dist / 160);
      const baseLift = idx >= chars.length - 3 ? -8 : 0;
      const lift = baseLift - influence * 22;
      const tilt = (e.clientX < center ? 1 : -1) * influence * 5;
      span.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
      if (idx !== chars.length - 1) {
        span.style.color = influence > 0.52 ? "var(--accent)" : "";
      }
    });
  };

  const onLeave = () => {
    if (!wrapRef.current) return;
    const spans = wrapRef.current.querySelectorAll(".kw-char");
    spans.forEach((span, idx) => {
      const baseLift = idx >= chars.length - 3 ? -8 : 0;
      span.style.transform = `translate3d(0, ${baseLift}px, 0) rotate(0deg)`;
      if (idx !== chars.length - 1) {
        span.style.color = "";
      }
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
