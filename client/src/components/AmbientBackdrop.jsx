const ARC_INDICES = Array.from({ length: 14 }, (_, i) => i);

export function AmbientBackdrop() {
  return (
    <>
      {/* Blue atmospheric aura on left & right */}
      <div
        aria-hidden="true"
        className="blue-auras pointer-events-none fixed inset-0 z-0"
      />

      {/* Concentric pulsing arcs on left */}
      <div aria-hidden="true" className="arc-lines left">
        {ARC_INDICES.map((i) => (
          <i
            key={i}
            style={{
              width: `${80 + i * 26}px`,
              animationDelay: `${i * 0.35}s`,
            }}
          />
        ))}
      </div>

      {/* Concentric pulsing arcs on right */}
      <div aria-hidden="true" className="arc-lines right">
        {ARC_INDICES.map((i) => (
          <i
            key={i}
            style={{
              width: `${80 + i * 26}px`,
              animationDelay: `${i * 0.35}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
