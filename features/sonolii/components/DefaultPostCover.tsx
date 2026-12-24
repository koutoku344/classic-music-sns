export default function DefaultPostCover() {
  return (
    <span aria-hidden="true" className="absolute inset-0 overflow-hidden bg-gradient-to-br from-ink-950 via-teal-50 to-ink-950">
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full text-gold-500" fill="none" stroke="currentColor">
        {[0, 1, 2, 3, 4].map(line => (
          <path key={line} opacity=".22" strokeWidth=".65" transform={`translate(0 ${line * 7})`}
            d="M-20 102 C80 185 210 12 340 65" />
        ))}
        <circle cx="160" cy="90" r="136" opacity=".12" strokeWidth=".8" />
        <circle cx="160" cy="90" r="143" opacity=".08" strokeWidth=".8" />
      </svg>
    </span>
  );
}
