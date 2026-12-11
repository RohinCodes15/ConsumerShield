"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

const DOT_COUNT = 1800;
const SPIN_RAD_PER_MS = 0.00018;
const TILT = 0.35;

interface Dot { x: number; y: number; z: number; land: boolean }

// Fibonacci sphere with a deterministic noise mask standing in for continents.
function buildDots(): Dot[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: DOT_COUNT }, (_, i) => {
    const y = 1 - (i / (DOT_COUNT - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    const lon = Math.atan2(Math.sin(t) * r, Math.cos(t) * r);
    const lat = Math.asin(y);
    const n = Math.sin(lat * 3 + 1) * Math.cos(lon * 2.3) + Math.sin(lon * 1.7 + lat * 2) * 0.6;
    return { x: Math.cos(t) * r, y, z: Math.sin(t) * r, land: n > 0.2 };
  });
}

function draw(ctx: CanvasRenderingContext2D, size: number, dots: Dot[], angle: number) {
  const radius = size * 0.42;
  const cosA = Math.cos(angle), sinA = Math.sin(angle), cosT = Math.cos(TILT), sinT = Math.sin(TILT);
  ctx.clearRect(0, 0, size, size);
  for (const d of dots) {
    const x1 = d.x * cosA - d.z * sinA;
    const z1 = d.x * sinA + d.z * cosA;
    const y2 = d.y * cosT - z1 * sinT;
    const z2 = d.y * sinT + z1 * cosT;
    if (z2 < 0) continue;
    ctx.fillStyle = d.land ? `rgba(12,10,8,${0.25 + z2 * 0.7})` : `rgba(12,10,8,${0.05 + z2 * 0.1})`;
    ctx.beginPath();
    ctx.arc(size / 2 + x1 * radius, size / 2 + y2 * radius, d.land ? 1.7 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Rotating dotted globe. Paused off-screen, drawn once under reduced motion. */
export function DottedGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dots = buildDots();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = canvas.clientWidth;
    canvas.width = canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let angle = 1.2, last = performance.now(), raf = 0, running = false;
    const frame = (now: number) => {
      angle += (now - last) * SPIN_RAD_PER_MS; last = now;
      draw(ctx, size, dots, angle);
      raf = requestAnimationFrame(frame);
    };
    if (reduce) { draw(ctx, size, dots, angle); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
    });
    io.observe(canvas);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [reduce]);

  return <canvas ref={canvasRef} role="img" aria-label="Rotating dotted globe with regional spend offices" className="aspect-square w-full max-w-[460px]" />;
}
