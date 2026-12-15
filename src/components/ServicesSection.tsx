import { SERVICES, ShipmentType } from '../data/logisticsData';
import { ResilientImage } from './ResilientImage';

interface ServicesSectionProps {
  onSelectService: (serviceType: ShipmentType) => void;
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  return (
    <section
      id="services"
      className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl flex flex-col gap-3">
            <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
              Our Services
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
              Comprehensive Courier, Cargo &amp; Shipping Solutions
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Choose the right service mode for every parcel, document, D2C order, or commercial consignment.
            </p>
          </div>
          <a
            href="#rate-calculator"
            className="inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-md bg-light-background border border-light-outline-variant text-light-primary font-body text-label-md font-semibold hover:border-light-primary hover:bg-light-primary-container transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              calculate
            </span>
            <span>Estimate Tariff &amp; Delivery Time</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {SERVICES.map((service) => {
            if (service.image) {
              return (
                <article
                  key={service.id}
                  className="h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant overflow-hidden flex flex-col justify-between hover:border-light-primary hover:shadow-md transition-all duration-200"
                >
                  <div>
                    <ResilientImage
                      src={service.image}
                      alt={service.imageAlt || service.title}
                      className="w-full h-48 object-cover"
                      fallbackIcon={service.icon}
                      fallbackLabel={service.title}
                    />
                    <div className="p-6 flex flex-col gap-2">
                      <div className="flex items-center gap-2 text-light-primary">
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          {service.icon}
                        </span>
                        <span className="font-body text-label-sm">{service.tag}</span>
                      </div>
                      <h3 className="font-headline text-title-lg text-deep-navy">{service.title}</h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {service.description}
                      </p>
                    </div>
                  </div>
                  <footer className="px-6 py-4 border-t border-light-outline-variant bg-light-background">
                    <a
                      href="#quote-form"
                      onClick={() => onSelectService(service.quoteType)}
                      className="inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:text-deep-navy transition-colors duration-150"
                    >
                      <span>Explore Service</span>
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        arrow_forward
                      </span>
                    </a>
                  </footer>
                </article>
              );
            }

            const iconBadgeClass =
              service.iconAccent === 'secondary'
                ? 'bg-light-secondary-container text-light-on-secondary-container'
                : 'bg-light-primary-container text-light-primary';

            return (
              <article
                key={service.id}
                className="h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant p-6 flex flex-col justify-between gap-5 hover:border-light-primary hover:shadow-md transition-all duration-200"
              >
                <div className="flex flex-col gap-4">
                  <span
                    className={`inline-flex items-center justify-center w-12 h-12 rounded-md ${iconBadgeClass}`}
                  >
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      {service.icon}
                    </span>
                  </span>
                  <div className="flex flex-col gap-2">
                    <span className="font-body text-label-sm text-light-primary">{service.tag}</span>
                    <h3 className="font-headline text-title-lg text-deep-navy">{service.title}</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {service.description}
                    </p>
                  </div>
                </div>
                <footer className="pt-4 border-t border-light-outline-variant">
                  <a
                    href="#quote-form"
                    onClick={() => onSelectService(service.quoteType)}
                    className="inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:text-deep-navy transition-colors duration-150"
                  >
                    <span>Explore Service</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </a>
                </footer>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
