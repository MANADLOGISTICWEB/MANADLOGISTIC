import { useState } from 'react';
import { AboutTestimonialsFaqFooter } from './components/AboutTestimonialsFaqFooter';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PartnersAndAudienceSections } from './components/PartnersAndAudienceSections';
import { QuoteSection } from './components/QuoteSection';
import { ServicesSection } from './components/ServicesSection';
import { TrackingSection } from './components/TrackingSection';
import { WhyChooseSection } from './components/WhyChooseSection';
import { ShipmentType } from './data/logisticsData';

export default function App() {
  const [selectedService, setSelectedService] = useState<ShipmentType>('Parcel');

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-light-background text-light-on-background font-body antialiased flex flex-col">
        <Header onSelectService={setSelectedService} />
        <main id="top" className="flex-1">
          <HeroSection />
          <TrackingSection />
          <ServicesSection onSelectService={setSelectedService} />
          <WhyChooseSection />
          <PartnersAndAudienceSections />
          <QuoteSection selectedService={selectedService} onServiceChange={setSelectedService} />
          <AboutTestimonialsFaqFooter />
        </main>
      </div>
    </ErrorBoundary>
  );
}
