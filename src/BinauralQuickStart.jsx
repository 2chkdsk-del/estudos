import React from "react";
import { Headphones, AlertTriangle } from "lucide-react";

const COLORS = { cardBorder: "#233350", gold: "#C9A24B", sub: "#93A2BA", text: "#EDEFF2" };

export default function BinauralQuickStart() {
  const start = () => window.dispatchEvent(new CustomEvent("binaural:play"));
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: COLORS.cardBorder }}>
      <div className="flex items-center gap-2 mb-2">
        <Headphones size={16} style={{ color: COLORS.gold }} />
        <span className="text-sm font-medium" style={{ color: COLORS.text }}>Som binaural</span>
      </div>
      <p className="text-[11px] mb-3" style={{ color: COLORS.sub }}>
        Batidas binaurais para foco. <b>Requer fones de ouvido.</b>
      </p>
      <button onClick={start}
        className="w-full rounded-lg px-3 py-2 text-sm font-medium"
        style={{ background: COLORS.gold, color: "#12203A" }}>
        Ativar som binaural
      </button>
      <div className="mt-2 flex gap-1.5 text-[10px]" style={{ color: COLORS.sub }}>
        <AlertTriangle size={11} style={{ color: COLORS.gold }} className="shrink-0 mt-0.5" />
        <span>Há avisos de segurança na primeira ativação.</span>
      </div>
    </div>
  );
}
