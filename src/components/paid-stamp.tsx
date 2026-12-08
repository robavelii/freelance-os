/**
 * The settled state pressed into the stock (Coral): the word in coral ink,
 * pushed into the paper by an offset shade and left uneven by a noise mask.
 * Render it once per page: the filter id is shared.
 */
export function PaidStamp({ className = "" }: { className?: string }) {
  return (
    <>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter id="press" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.35" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" result="inked" />
          <feOffset in="SourceAlpha" dx="0.6" dy="0.8" result="wall" />
          <feComposite in="wall" in2="SourceAlpha" operator="out" result="edge" />
          <feFlood floodColor="black" floodOpacity="0.18" />
          <feComposite in2="edge" operator="in" result="shade" />
          <feMerge>
            <feMergeNode in="inked" />
            <feMergeNode in="shade" />
          </feMerge>
        </filter>
      </svg>
      <span
        aria-hidden="true"
        className={`inline-block -rotate-6 select-none rounded-[var(--radius-input)] border-2 border-paid px-3 py-0.5 text-3xl font-semibold tracking-[var(--tracking-display)] text-paid [filter:url(#press)] ${className}`}
      >
        Paid
      </span>
    </>
  );
}
