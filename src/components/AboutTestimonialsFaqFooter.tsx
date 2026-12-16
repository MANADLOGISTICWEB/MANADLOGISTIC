import { useState } from 'react';
import { FAQ_ITEMS, IMAGES, TESTIMONIALS } from '../data/logisticsData';
import { LogoMark, ResilientImage } from './ResilientImage';

type PolicyModalType = 'privacy' | 'terms' | null;

export function AboutTestimonialsFaqFooter() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [policyModal, setPolicyModal] = useState<PolicyModalType>(null);

  return (
    <>
      {/* 10. ABOUT MANAD */}
      <section id="about-us" className="py-16 lg:py-20 bg-light-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <ResilientImage
                src={IMAGES.aboutHub}
                alt="Modern MANAD LOGISTIC SERVICES operations hub and dispatch floor"
                className="w-full h-72 sm:h-96 object-cover rounded-xl border border-light-outline-variant shadow-md"
                fallbackIcon="warehouse"
                fallbackLabel="MANAD Operations Hub"
              />
            </div>
            <div className="lg:col-span-6 flex flex-col gap-5">
              <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
                About MANAD
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
                Connecting Businesses Through Smarter Logistics.
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                MANAD LOGISTIC SERVICES was built with a straightforward objective: to make domestic and international courier, cargo, and business shipping convenient, accessible, and dependable.
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Instead of navigating multiple carrier desks separately, individuals, D2C sellers, SMEs, and corporate teams can coordinate multi-carrier shipping options, pickup scheduling, and tracking support through one responsive partner.
              </p>
              <div className="pt-2">
                <a
                  href="#quote-form"
                  className="inline-flex items-center gap-2 font-body text-label-lg text-light-primary hover:text-deep-navy transition-colors duration-150"
                >
                  <span>Partner With MANAD</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. TESTIMONIALS (SAMPLE PLACEHOLDERS) */}
      <section
        id="testimonials"
        className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl flex flex-col gap-3">
              <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
                Client Feedback
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
                Trusted Coordination Across Shipments
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-container text-on-warning-container self-start font-body text-label-sm shrink-0 whitespace-nowrap">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                edit_note
              </span>
              <span>Sample Placeholder Testimonials</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {TESTIMONIALS.map((item) => (
              <article
                key={item.name}
                className="h-full p-6 rounded-lg bg-light-background border border-light-outline-variant flex flex-col justify-between gap-4"
              >
                <p className="font-body text-body-md text-deep-navy text-pretty">{item.quote}</p>
                <div className="pt-4 border-t border-light-outline-variant">
                  <p className="font-headline text-title-md text-deep-navy">{item.name}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{item.role}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 12. FAQ */}
      <section id="faq" className="py-16 lg:py-20 bg-light-background">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="text-center flex flex-col gap-3">
            <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
              Frequently Asked Questions
            </span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy">
              Answers to Common Shipping Questions
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={item.question}
                  className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-150"
                  >
                    <span className="font-headline text-title-md text-deep-navy">{item.question}</span>
                    <span
                      className={`material-symbols-outlined text-light-primary transition-transform duration-150 shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-3 border-t border-light-outline-variant">
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {item.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. FOOTER */}
      <footer
        id="contact-us"
        className="bg-deep-navy text-pure-white pt-16 pb-8 border-t border-dark-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="flex flex-col gap-4">
              <div className="bg-pure-white px-3 py-2 rounded-md self-start shadow-sm">
                <LogoMark
                  src={IMAGES.logo}
                  alt="MANAD LOGISTIC SERVICES — Domestic, International Couriers & Cargo"
                  className="h-12 sm:h-14 w-auto object-contain"
                />
              </div>
              <p className="font-body text-label-md text-golden-yellow">
                Domestic, International Couriers &amp; Cargo
              </p>
              <p className="font-body text-body-sm text-dark-on-surface-variant">
                Multi-carrier courier and logistics aggregator bringing dependable domestic, international, e-commerce, and cargo shipping together.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="font-headline text-title-md text-pure-white">Quick Links</h3>
              <ul className="flex flex-col gap-2 font-body text-body-sm text-dark-on-surface-variant">
                <li>
                  <a href="#top" className="hover:text-golden-yellow transition-colors duration-150">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about-us" className="hover:text-golden-yellow transition-colors duration-150">
                    About Us
                  </a>
                </li>
                <li>
                  <a
                    href="#track-shipment"
                    className="hover:text-golden-yellow transition-colors duration-150"
                  >
                    Track Shipment
                  </a>
                </li>
                <li>
                  <a
                    href="#courier-partners"
                    className="hover:text-golden-yellow transition-colors duration-150"
                  >
                    Courier Partners
                  </a>
                </li>
                <li>
                  <a href="#quote-form" className="hover:text-golden-yellow transition-colors duration-150">
                    Get a Quote
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-golden-yellow transition-colors duration-150">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="font-headline text-title-md text-pure-white">Services</h3>
              <ul className="flex flex-col gap-2 font-body text-body-sm text-dark-on-surface-variant">
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    Domestic Courier
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    International Courier
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    E-commerce Shipping
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    Cargo &amp; Bulk Logistics
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    Business Courier Solutions
                  </a>
                </li>
                <li>
                  <a href="#services" className="hover:text-golden-yellow transition-colors duration-150">
                    Reverse Logistics
                  </a>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <h3 className="font-headline text-title-md text-pure-white">Contact Us</h3>
              <ul className="flex flex-col gap-2.5 font-body text-body-sm text-dark-on-surface-variant">
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-golden-yellow text-title-md shrink-0 mt-0.5" aria-hidden="true">
                    call
                  </span>
                  <span className="font-mono tabular-nums">+91 93215 29749 / 91672 49945 / 88791 47924</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-golden-yellow text-title-md shrink-0" aria-hidden="true">
                    mail
                  </span>
                  <span>mangesh.tawari@manadexpress.in</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-golden-yellow text-title-md shrink-0 mt-0.5" aria-hidden="true">
                    location_on
                  </span>
                  <span>C/02, Sai Shraddha Complex, Behind Registration Office, Katrap, Badlapur, MH – 421503</span>
                </li>
              </ul>
              <a
                href="https://wa.me/919321529749"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-golden-yellow text-on-golden-yellow font-body text-label-md font-semibold hover:brightness-95 self-start transition-all duration-150 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  forum
                </span>
                <span>WhatsApp Enquiry</span>
              </a>
            </div>
          </div>

          <div className="pt-6 border-t border-dark-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4 font-body text-body-sm text-dark-on-surface-variant">
            <p>© 2026 MANAD LOGISTIC SERVICES. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => setPolicyModal('privacy')}
                className="hover:text-golden-yellow transition-colors duration-150 cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="hover:text-golden-yellow transition-colors duration-150 cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
              <span className="text-dark-outline">Social: [LinkedIn] · [Instagram] · [Facebook]</span>
            </div>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/60 p-4"
          onClick={() => setPolicyModal(null)}
        >
          <div
            className="max-w-lg w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant pb-3">
              <h3 id="policy-modal-title" className="font-headline text-title-lg text-deep-navy">
                {policyModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close dialog"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md text-deep-navy hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {policyModal === 'privacy'
                ? 'MANAD LOGISTIC SERVICES uses enquiry details (name, contact info, pickup/delivery pincodes, and shipment specifications) solely to coordinate courier quotes, pickups, and tracking support.'
                : 'All courier and cargo shipments coordinated through MANAD LOGISTIC SERVICES are subject to standard carrier transit timelines, packaging guidelines, and applicable domestic or international customs regulations.'}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="px-5 py-2 rounded-md bg-light-primary text-light-on-primary font-body text-label-md font-semibold hover:bg-deep-navy transition-colors duration-150"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
