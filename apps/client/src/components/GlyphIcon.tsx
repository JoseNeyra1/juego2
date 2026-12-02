import { getGlyphById } from '@juego/shared';

export function GlyphIcon({ glyphId, size = 34 }: { glyphId: string; size?: number }) {
  const glyph = getGlyphById(glyphId);
  return (
    <div
      className="inline-flex items-center justify-center rounded-md border border-[#8c6a43]/70 bg-[#110d10]/90 shrink-0"
      style={{ width: size, height: size }}
      title={glyph.nombreVisual}
    >
      <svg width={size - 6} height={size - 6} viewBox="0 0 32 32" fill="none">
        <path
          d={glyph.svgPath}
          stroke={glyph.color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
