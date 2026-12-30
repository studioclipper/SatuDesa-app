type SatuDesaLogoProps = {
  compact?: boolean;
  inverse?: boolean;
  className?: string;
  markClassName?: string;
};

export function SatuDesaMark({ className = "h-10 w-10", inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Logo SatuDesa" className={className} fill="none">
      <path d="M7 29.5 32 8l25 21.5" stroke={inverse ? "#F7F5EF" : "#0B4D3B"} strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 35.5 32 29v20" stroke="#D4A017" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 55c6.2-5.3 13-8 20-8s13.8 2.7 20 8" stroke="#D4A017" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

export function SatuDesaLogo({ compact = false, inverse = false, className = "", markClassName }: SatuDesaLogoProps) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <SatuDesaMark inverse={inverse} className={markClassName ?? (compact ? "h-9 w-9 shrink-0" : "h-11 w-11 shrink-0")} />
      {!compact && (
        <span className="whitespace-nowrap text-[1.2rem] font-extrabold leading-none tracking-[-.055em]">
          <span className={inverse ? "text-[#F7F5EF]" : "text-[#0B4D3B]"}>Satu</span><span className="text-[#D4A017]">Desa</span>
        </span>
      )}
    </span>
  );
}
