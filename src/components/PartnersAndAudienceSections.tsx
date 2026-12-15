import { COURIER_PARTNERS, HOW_IT_WORKS_STEPS, WHO_WE_SERVE } from '../data/logisticsData';

export function PartnersAndAudienceSections() {
  return (
    <>
      {/* 6. MULTI-COURIER ADVANTAGE */}
      <section id="courier-partners" className="py-16 lg:py-20 bg-light-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl flex flex-col gap-3">
              <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
                Multi-Courier Advantage
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
                More Courier Choices. Smarter Shipping Decisions.
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Designed to bring leading domestic and international courier networks together under one roof so shippers can select the right fit for each consignment.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container text-deep-navy border border-light-outline-variant self-start font-body text-label-sm shrink-0 whitespace-nowrap">
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                info
              </span>
              <span>Illustrative / Prospective Carrier Logos</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {COURIER_PARTNERS.map((partner) => (
              <div
                key={partner.name}
                className="min-w-0 min-h-24 rounded-lg bg-light-surface-container-lowest border border-dashed border-light-outline-variant flex flex-col items-center justify-center p-4 text-center"
              >
                <span
                  className={`font-headline ${
                    partner.isMore ? 'text-title-md text-light-primary' : 'text-title-lg text-deep-navy'
                  }`}
                >
                  {partner.name}
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  {partner.subtitle}
                </span>
              </div>
            ))}
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant">
            Disclaimer: Carrier names shown above are illustrative placeholders representing prospective multi-courier options and do not imply active commercial integration unless confirmed.
          </p>
        </div>
      </section>

      {/* 7. WHO WE SERVE */}
      <section
        id="who-we-serve"
        className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="max-w-2xl flex flex-col gap-3">
            <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
              Who We Serve
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
              Built for Every Shipper, From Single Parcels to Enterprise Cargo
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
            {WHO_WE_SERVE.map((audience) => (
              <article
                key={audience.title}
                className="h-full p-5 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-3"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-primary-container text-light-primary">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {audience.icon}
                  </span>
                </span>
                <h3 className="font-headline text-title-md text-deep-navy">{audience.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {audience.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. HOW IT WORKS */}
      <section id="how-it-works" className="py-16 lg:py-20 bg-light-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="max-w-2xl flex flex-col gap-3">
            <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
              How It Works
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
              Four Simple Steps From Enquiry to Delivery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-stretch">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="h-full p-6 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-title-lg font-bold text-light-primary tabular-nums">
                    {item.step}
                  </span>
                  <span className="material-symbols-outlined text-golden-yellow text-headline-md" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-deep-navy">{item.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
