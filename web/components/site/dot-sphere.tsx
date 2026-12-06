"use client";

import { useEffect, useRef } from "react";

// The hero's middle: a sphere of dots that turns slowly on its own. Drag it with the
// mouse or a finger to spin it; it keeps the spin for a moment, then eases back to the
// slow turn. One canvas, no library. Pauses off screen; stands still for reduced motion.

const SIZE = 360; // canvas size in CSS pixels
const RADIUS = 140;
const COUNT = 520;
const IDLE_SPIN = 0.0035; // radians per frame around the vertical axis
const FRICTION = 0.95; // how fast a flick slows down
const DRAG_SPEED = 0.008; // radians per pixel dragged

type Point = { x: number; y: number; z: number; accent: boolean };

/** Points spread evenly over a sphere (a Fibonacci lattice). About one in fourteen is orange. */
function makePoints(): Point[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - (i / (COUNT - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * golden;
    return { x: Math.cos(angle) * ring, y, z: Math.sin(angle) * ring, accent: i % 14 === 3 };
  });
}

export function DotSphere({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue("--foreground").trim() || "#141414";
    const accent = css.getPropertyValue("--accent").trim() || "#e8551f";
    const points = makePoints();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);

    // Current rotation and spin speed, around the vertical (yaw) and horizontal (pitch) axes.
    let yaw = 0.4;
    let pitch = -0.35;
    let spinYaw = IDLE_SPIN;
    let spinPitch = 0;

    const draw = () => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const projected = points.map((p) => {
        const x1 = p.x * cy + p.z * sy; // turn around the vertical axis
        const z1 = -p.x * sy + p.z * cy;
        const y2 = p.y * cp - z1 * sp; // then tilt around the horizontal axis
        const z2 = p.y * sp + z1 * cp;
        return { x: x1, y: y2, z: z2, accent: p.accent };
      });
      projected.sort((a, b) => a.z - b.z); // far dots first, near dots on top
      for (const p of projected) {
        const depth = (p.z + 1) / 2; // 0 at the back, 1 at the front
        const scale = 0.75 + depth * 0.5;
        ctx.globalAlpha = p.accent ? 0.35 + depth * 0.65 : 0.08 + depth * 0.72;
        ctx.fillStyle = p.accent ? accent : ink;
        ctx.beginPath();
        ctx.arc(SIZE / 2 + p.x * RADIUS * scale, SIZE / 2 + p.y * RADIUS * scale, (p.accent ? 2.6 : 1.7) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw();
      return;
    }

    // Dragging: follow the pointer, and remember the last move as the flick speed.
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      spinYaw = (e.clientX - lastX) * DRAG_SPEED;
      spinPitch = (e.clientY - lastY) * DRAG_SPEED;
      yaw += spinYaw;
      pitch += spinPitch;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 16.7, 2); // in 60fps frames, capped after a stall
      last = now;
      if (!dragging) {
        // A flick slows down until only the slow idle turn is left.
        spinYaw = IDLE_SPIN + (spinYaw - IDLE_SPIN) * FRICTION ** dt;
        spinPitch *= FRICTION ** dt;
        yaw += spinYaw * dt;
        pitch += spinPitch * dt;
        pitch += (-0.35 - pitch) * 0.01 * dt; // drift back to the resting tilt
      }
      draw();
      frame = requestAnimationFrame(step);
    };

    // Run only while on screen and the tab is visible.
    const run = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    let onScreen = false;
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && !document.hidden) run();
      else stop();
    });
    observer.observe(canvas);
    const onVisibility = () => (document.hidden || !onScreen ? stop() : run());
    document.addEventListener("visibilitychange", onVisibility);
    draw();

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      width={SIZE}
      height={SIZE}
      className={className}
      style={{ aspectRatio: "1 / 1", cursor: "grab", touchAction: "none" }}
    />
  );
}
