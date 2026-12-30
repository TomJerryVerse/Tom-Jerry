import { useRef, useState } from 'react';

interface TouchControlsProps {
  visible: boolean;
  onVectorChange: (x: number, y: number) => void;
}

/**
 * Responsive thumb joystick for phones, tablets, and narrow Free4Talk iframes.
 * Supports both portrait AND landscape touch devices (never hidden by sm:hidden).
 * Users can also drag anywhere directly on the game canvas to steer!
 */
export function TouchControls({ visible, onVectorChange }: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const activePointer = useRef<number | null>(null);

  if (!visible) return null;

  const updateFromClient = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onVectorChange(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={padRef}
      className="fixed bottom-2 right-2 sm:bottom-4 sm:right-4 z-20 w-[76px] h-[76px] sm:w-24 sm:h-24 rounded-full bg-[#FAF3E0]/70 border-2 sm:border-3 border-[#2A211B] shadow-[0_3px_0_#2A211B] sm:shadow-[0_4px_0_#2A211B] touch-none flex items-center justify-center lg:hidden select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointer.current = e.pointerId;
        setActive(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.stopPropagation();
        activePointer.current = null;
        setActive(false);
        setKnob({ x: 0, y: 0 });
        onVectorChange(0, 0);
      }}
      onPointerCancel={() => {
        activePointer.current = null;
        setActive(false);
        setKnob({ x: 0, y: 0 });
        onVectorChange(0, 0);
      }}
      aria-label="Touch joystick control"
    >
      {/* Subtle 4-way directional arrows inside the joystick base */}
      <span aria-hidden="true" className="absolute top-1 sm:top-1.5 text-[8px] sm:text-[10px] font-black text-[#6B4423]/70 pointer-events-none">▲</span>
      <span aria-hidden="true" className="absolute bottom-1 sm:bottom-1.5 text-[8px] sm:text-[10px] font-black text-[#6B4423]/70 pointer-events-none">▼</span>
      <span aria-hidden="true" className="absolute left-1.5 sm:left-2 text-[8px] sm:text-[10px] font-black text-[#6B4423]/70 pointer-events-none">◀</span>
      <span aria-hidden="true" className="absolute right-1.5 sm:right-2 text-[8px] sm:text-[10px] font-black text-[#6B4423]/70 pointer-events-none">▶</span>
      <div
        className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 sm:border-3 border-[#2A211B] pointer-events-none transition-colors ${
          active ? 'bg-[#FFE047]' : 'bg-[#F5B727]'
        }`}
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
