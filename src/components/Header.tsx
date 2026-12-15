import { useState } from 'react';
import { IMAGES, ShipmentType } from '../data/logisticsData';
import { LogoMark } from './ResilientImage';

interface HeaderProps {
  onSelectService?: (serviceType: ShipmentType) => void;
}

const NAV_ITEMS: Array<{ label: string; href: string; serviceType?: ShipmentType }> = [
  { label: 'Home', href: '#top' },
  { label: 'About Us', href: '#about-us' },
  { label: 'Domestic Courier', href: '#services', serviceType: 'Parcel' },
  { label: 'International Courier', href: '#services', serviceType: 'International' },
  { label: 'E-commerce Shipping', href: '#services', serviceType: 'Parcel' },
  { label: 'Cargo & Logistics', href: '#services', serviceType: 'Cargo' },
  { label: 'Courier Partners', href: '#courier-partners' },
  { label: 'Contact Us', href: '#contact-us' },
];

export function Header({ onSelectService }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (serviceType?: ShipmentType) => {
    if (serviceType && onSelectService) {
      onSelectService(serviceType);
    }
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-light-surface-container-lowest border-b border-light-outline-variant shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <a
          href="#top"
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
        >
          <LogoMark
            src={IMAGES.logo}
            alt="MANAD LOGISTIC SERVICES — Domestic, International Couriers & Cargo"
            className="h-11 sm:h-12 w-auto object-contain"
          />
        </a>

        <nav aria-label="Primary Navigation" className="hidden xl:flex items-center gap-5">
          {NAV_ITEMS.map((item, idx) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => handleNavClick(item.serviceType)}
              className={`font-body text-label-md whitespace-nowrap shrink-0 transition-colors duration-150 ${
                idx === 0
                  ? 'text-light-primary font-semibold hover:text-deep-navy'
                  : 'text-deep-navy hover:text-light-primary'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#track-shipment"
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body font-semibold hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              package_2
            </span>
            <span className="font-body text-label-md">Track Shipment</span>
          </a>

          <a
            href="#quote-form"
            className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <span className="font-body text-label-md">Get a Quote</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low text-deep-navy hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-4">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
            {NAV_ITEMS.map((item, idx) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => handleNavClick(item.serviceType)}
                className={`px-3 py-2 rounded-md font-body text-label-lg transition-colors duration-150 ${
                  idx === 0
                    ? 'text-light-primary bg-light-primary-container'
                    : 'text-deep-navy hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </a>
            ))}
            <a
              href="#track-shipment"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 px-3 py-2.5 rounded-md font-body text-label-lg text-center bg-light-primary text-light-on-primary hover:bg-deep-navy transition-colors duration-150"
            >
              Track Shipment
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
