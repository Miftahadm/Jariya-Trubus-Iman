interface BrandLogoProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-7 h-7', text: 'text-xl' },
  md: { box: 'w-9 h-9', text: 'text-2xl' },
  lg: { box: 'w-12 h-12', text: 'text-3xl' },
};

export function BrandLogoMark({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#14532D" />
      <path
        d="M14 48V29.5C14 20.5 22 14 32 10.5C42 14 50 20.5 50 29.5V48"
        stroke="#C59A4B"
        strokeOpacity="0.45"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Flowing 'j' monogram representing continuous charity (jariya) */}
      <path
        d="M35.5 23.5V39.2C35.5 45.4 30.8 49.5 24.8 49.5C20.9 49.5 18 47.4 17 44.3"
        stroke="#FBF9F5"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Rising giving arc representing personal connection ('mu') */}
      <path
        d="M35.5 34.5C39.8 34.5 43.2 31.4 45 27.2"
        stroke="#D4AA5A"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Twin sprout/droplet crown above 'j' symbolizing eternal growing reward */}
      <path
        d="M35.5 19.2C35.5 14.8 39.2 12 43.2 12C43.2 16.2 39.9 19.2 35.5 19.2Z"
        fill="#D4AA5A"
      />
      <path
        d="M34.2 19.2C34.2 15.8 31.3 13.6 28.2 13.6C28.2 16.9 30.8 19.2 34.2 19.2Z"
        fill="#FBF9F5"
        fillOpacity="0.92"
      />
    </svg>
  );
}

export function BrandLogo({
  brandName = 'jariyamu',
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const dims = SIZE_MAP[size];
  const lower = brandName.toLowerCase();
  const isDefaultJariyamu = lower === 'jariyamu';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <BrandLogoMark className={dims.box} />
      {showWordmark && (
        <span
          className={`font-editorial ${dims.text} font-semibold tracking-tight leading-none text-[#171A18]`}
        >
          {isDefaultJariyamu ? (
            <>
              <span>jariya</span>
              <span className="text-[#14532D]">mu</span>
            </>
          ) : (
            brandName
          )}
        </span>
      )}
    </span>
  );
}
