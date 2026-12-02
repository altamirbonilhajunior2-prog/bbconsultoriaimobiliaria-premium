"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
type Point = { x: number; y: number };
export default function SigningCanvas({ label, onChange }: { label: string; onChange: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const active = useRef<number | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; }, [onChange]);
  function paint() {
    const el = canvas.current; if (!el) return;
    const ctx = el.getContext("2d"); if (!ctx) return;
    ctx.fillStyle = "white"; ctx.fillRect(0, 0, el.width, el.height);
    ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2.4 * el.width / el.getBoundingClientRect().width;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const stroke of strokes.current) {
      ctx.beginPath();
      stroke.forEach((point, i) => { const x = point.x * el.width, y = point.y * el.height; if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
    }
  }
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const resize = () => {
      const box = el.getBoundingClientRect(); if (!box.width) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.min(2000, Math.round(box.width * ratio)); el.height = Math.round(box.height * ratio);
      paint();
      if (strokes.current.some(s => s.length > 1)) change.current(el.toDataURL("image/png"));
    };
    resize(); const observer = new ResizeObserver(resize); observer.observe(el);
    return () => observer.disconnect();
  }, []);
  function point(e: PointerEvent<HTMLCanvasElement>): Point {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)), y: Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)) };
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const ink = strokes.current.some(s => s.length > 1);
    setHasInk(ink); onChange(ink ? e.currentTarget.toDataURL("image/png") : "");
  }
  return <div className="space-y-2">
    <p className="font-semibold text-zinc-950">{label}</p>
    <canvas ref={canvas} aria-label={label} className="h-44 w-full touch-none rounded-lg border-2 border-amber-600 bg-white" style={{ touchAction: "none" }}
      onPointerDown={e => { if (active.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return; e.preventDefault(); active.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); strokes.current.push([point(e)]); }}
      onPointerMove={e => { if (active.current !== e.pointerId) return; e.preventDefault(); const stroke = strokes.current.at(-1)!; const next = point(e); const previous = stroke.at(-1)!; if (Math.abs(next.x - previous.x) + Math.abs(next.y - previous.y) < .002) return; stroke.push(next); paint(); }}
      onPointerUp={finish} onPointerCancel={finish} />
    <div className="flex items-center justify-between gap-3 text-sm"><span className="text-zinc-600">Assine com o dedo dentro do quadro.</span>
      <button type="button" disabled={!hasInk} onClick={() => { strokes.current = []; active.current = null; paint(); setHasInk(false); onChange(""); }} className="min-h-11 rounded border border-zinc-400 px-4 text-zinc-900 disabled:opacity-40">Limpar</button>
    </div>
  </div>;
}
