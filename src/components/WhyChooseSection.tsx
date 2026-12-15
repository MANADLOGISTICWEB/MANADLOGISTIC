import { WHY_CHOOSE_ITEMS } from '../data/logisticsData';

export function WhyChooseSection() {
  return (
    <section id="why-manad" className="py-16 lg:py-20 bg-deep-navy text-pure-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl flex flex-col gap-3">
            <span className="font-body text-label-md text-golden-yellow uppercase tracking-wider">
              Why Choose MANAD
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-pure-white text-balance">
              One Logistics Partner. Multiple Shipping Possibilities.
            </h2>
          </div>
          <a
            href="#quote-form"
            className="inline-flex items-center gap-2 self-start lg:self-auto px-5 py-3 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold hover:brightness-95 transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <span className="font-body text-label-lg">Request a Consultation</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WHY_CHOOSE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="p-6 rounded-lg bg-dark-surface-container border border-dark-outline-variant flex items-start gap-4"
            >
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-golden-yellow text-on-golden-yellow shrink-0">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  {item.icon}
                </span>
              </span>
              <div>
                <h3 className="font-headline text-title-md text-pure-white mb-1">{item.title}</h3>
                <p className="font-body text-body-sm text-dark-on-surface-variant text-pretty">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
