import { useState } from 'react';
import { Landmark } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'Pondok Pesantren Trubus Iman',
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EBE6DF] to-[#DFD8CA] text-[#14532D] p-6 text-center ${className}`}
      >
        <Landmark className="w-8 h-8 mb-2 opacity-75" aria-hidden="true" />
        <span className="font-editorial text-lg font-semibold text-[#171A18]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
