const SWEEP_SECONDS = 8;

const BLIPS = [
  { angle: 38, radius: 0.62 },
  { angle: 96, radius: 0.34 },
  { angle: 141, radius: 0.78 },
  { angle: 205, radius: 0.52 },
  { angle: 252, radius: 0.86 },
  { angle: 300, radius: 0.41 },
  { angle: 334, radius: 0.7 },
];

export function RadarBackdrop() {
  return (
    <div aria-hidden className="login-backdrop">
      <div className="login-scope">
        <div className="login-scope-grid" />
        <div className="login-scope-sweep" style={{ animationDuration: `${SWEEP_SECONDS}s` }} />
        {BLIPS.map(({ angle, radius }) => {
          const rad = (angle * Math.PI) / 180;
          return (
            <span
              key={angle}
              className="login-blip"
              style={{
                left: `${50 + 50 * radius * Math.sin(rad)}%`,
                top: `${50 - 50 * radius * Math.cos(rad)}%`,
                animationDuration: `${SWEEP_SECONDS}s`,
                animationDelay: `${((angle / 360) * SWEEP_SECONDS).toFixed(2)}s`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
