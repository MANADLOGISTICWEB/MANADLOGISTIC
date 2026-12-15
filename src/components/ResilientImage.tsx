import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackIcon = 'local_shipping',
  fallbackLabel = 'MANAD Logistics',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-light-primary-container via-light-surface-container to-light-surface-container-low text-deep-navy p-6 text-center ${className}`}
      >
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-light-primary text-light-on-primary">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {fallbackIcon}
          </span>
        </span>
        <span className="font-headline text-title-md text-deep-navy">{fallbackLabel}</span>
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

interface LogoMarkProps {
  src: string;
  alt: string;
  className?: string;
}

export function LogoMark({ src, alt, className = 'h-11 sm:h-12 w-auto object-contain' }: LogoMarkProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="inline-flex items-center gap-2.5 select-none">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary text-golden-yellow">
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            local_shipping
          </span>
        </span>
        <span className="font-display text-title-lg font-extrabold tracking-tight text-deep-navy whitespace-nowrap">
          MANAD LOGISTICS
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
