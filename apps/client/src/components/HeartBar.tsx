export function HeartBar({ hp, maxHp }: { hp: number; maxHp: number }) {
  const totalContainers = Math.ceil(maxHp / 2);
  const path =
    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

  return (
    <div className="flex items-center gap-1" aria-label={`Vida ${hp} de ${maxHp}`}>
      {Array.from({ length: totalContainers }).map((_, idx) => {
        const remaining = hp - idx * 2;
        if (remaining >= 2) {
          return (
            <svg key={idx} className="w-5 h-5" viewBox="0 0 24 24">
              <path d={path} fill="#ef4444" stroke="#450a0a" strokeWidth="1.8" />
              <circle cx="7.5" cy="7.5" r="1.5" fill="rgba(255,255,255,0.65)" />
            </svg>
          );
        }
        if (remaining === 1) {
          const clipId = `half_heart_${idx}`;
          return (
            <svg key={idx} className="w-5 h-5" viewBox="0 0 24 24">
              <defs>
                <clipPath id={clipId}>
                  <rect x="0" y="0" width="12" height="24" />
                </clipPath>
              </defs>
              <path d={path} fill="#2b191b" stroke="#450a0a" strokeWidth="1.8" />
              <path d={path} fill="#ef4444" clipPath={`url(#${clipId})`} />
            </svg>
          );
        }
        return (
          <svg key={idx} className="w-5 h-5" viewBox="0 0 24 24">
            <path d={path} fill="#2b191b" stroke="#7f1d1d" strokeWidth="1.8" />
          </svg>
        );
      })}
      <span className="ml-1 text-[11px] font-mono text-rose-200/80">
        {hp}/{maxHp}
      </span>
    </div>
  );
}
