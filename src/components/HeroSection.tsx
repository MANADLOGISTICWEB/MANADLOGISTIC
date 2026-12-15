import { IMAGES } from '../data/logisticsData';
import { ResilientImage } from './ResilientImage';

export function HeroSection() {
  return (
    <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container">
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                hub
              </span>
              <span className="font-body text-label-md">Multi-Carrier Courier &amp; Cargo Aggregator</span>
            </div>

            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-deep-navy text-balance">
              Your Shipments. Our Responsibility. Delivered with Care.
            </h1>

            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
              From local deliveries to international destinations, MANAD LOGISTIC SERVICES brings dependable courier, cargo and shipping solutions together for individuals and businesses.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#quote-form"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <span className="font-body text-label-lg">Get a Shipping Quote</span>
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  arrow_forward
                </span>
              </a>
              <a
                href="#track-shipment"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-light-primary text-light-on-primary font-body font-semibold shadow-sm hover:bg-deep-navy active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  location_searching
                </span>
                <span className="font-body text-label-lg">Track Your Shipment</span>
              </a>
            </div>

            <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2 text-deep-navy">
                <span className="material-symbols-outlined text-light-primary text-title-lg" aria-hidden="true">
                  local_shipping
                </span>
                <span className="font-body text-label-md">Domestic Courier</span>
              </div>
              <span className="text-light-outline-variant hidden sm:inline" aria-hidden="true">
                |
              </span>
              <div className="flex items-center gap-2 text-deep-navy">
                <span className="material-symbols-outlined text-light-primary text-title-lg" aria-hidden="true">
                  flight_takeoff
                </span>
                <span className="font-body text-label-md">International Shipping</span>
              </div>
              <span className="text-light-outline-variant hidden sm:inline" aria-hidden="true">
                |
              </span>
              <div className="flex items-center gap-2 text-deep-navy">
                <span className="material-symbols-outlined text-light-primary text-title-lg" aria-hidden="true">
                  inventory_2
                </span>
                <span className="font-body text-label-md">Cargo &amp; Logistics</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-xl overflow-hidden border border-light-outline-variant shadow-lg bg-light-surface-container-low">
              <ResilientImage
                src={IMAGES.heroTruck}
                alt="MANAD LOGISTIC SERVICES delivery truck and neatly stacked parcel boxes at a logistics dispatch hub"
                className="w-full h-72 sm:h-96 lg:h-[440px] object-cover"
                fallbackIcon="local_shipping"
                fallbackLabel="MANAD Logistics Dispatch Hub"
              />
              <div className="p-4 sm:p-5 bg-deep-navy text-pure-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-golden-yellow text-on-golden-yellow shrink-0">
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      verified
                    </span>
                  </span>
                  <div>
                    <p className="font-headline text-title-md text-pure-white">Unified Dispatch Desk</p>
                    <p className="font-body text-body-sm text-dark-on-surface-variant text-balance">
                      Single point of coordination for parcels, D2C &amp; cargo
                    </p>
                  </div>
                </div>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1 font-body text-label-md text-golden-yellow hover:underline whitespace-nowrap shrink-0"
                >
                  <span className="font-body text-label-md">How It Works</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    chevron_right
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
