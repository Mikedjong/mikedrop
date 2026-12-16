// Woordmerk van Mike Drop: de schuine gouden stempel (zoals de Mike Drop in het spel),
// met MIKE / DROP onder elkaar en een vallende microfoon. Ontwerp december 2026.
export default function Woordmerk() {
  return (
    <h1 className="woordmerk" aria-label="Mike Drop">
      <span className="woordmerk-stempel">
        <span className="woordmerk-tekst">
          <span>MIKE</span>
          <span className="woordmerk-drop">DROP</span>
        </span>
        <VallendeMicrofoon className="woordmerk-microfoon" />
      </span>
    </h1>
  );
}

/** Microfoon die naar beneden valt, met valstreepjes. Kleur via CSS (`color`, `--strepen`). */
export function VallendeMicrofoon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g transform="rotate(35 32 34)" fill="currentColor">
        <circle cx="32" cy="16" r="11" />
        <path
          d="M24 13h16M22 17.5h20M24 22h16"
          stroke="var(--achtergrond)"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="26" y="26" width="12" height="4" rx="1.5" />
        <path d="M27 31h10l-3 27a2 2 0 0 1-4 0z" />
      </g>
      <path
        d="M22 3l3 7M14 9l4 6M31 1l1 6"
        stroke="var(--strepen, var(--goud))"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
