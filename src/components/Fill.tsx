/** Строки, набранные от края до края. size в cqw, stretch подобран скриптом design/fit. */
export type FillLine = readonly [size: number, stretch: number, gap?: number];

export function Fill({ lines, fit, as: Tag = 'h2', className = '' }: { lines: readonly string[]; fit: readonly FillLine[]; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string }) {
  return (
    <div className="cq">
      <Tag className={`disp ${className}`}>
        {lines.map((line, i) => (
          <span key={line} className="fill" style={{ fontSize: `${fit[i][0]}cqw`, fontStretch: `${fit[i][1]}%`, marginTop: fit[i][2] ? `${fit[i][2]}cqw` : undefined }}>{line} </span>
        ))}
      </Tag>
    </div>
  );
}
