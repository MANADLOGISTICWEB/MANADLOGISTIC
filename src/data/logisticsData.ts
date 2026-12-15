export type ShipmentType = 'Document' | 'Parcel' | 'Cargo' | 'International';

export const IMAGES = {
  logo: 'https://lh3.googleusercontent.com/aida/ALJJyrAaHURF0ZlxhwqPc8njWELPSEcWP5OUhwE_a1nL4uY2IawEd1YWPAl3rs8S5KIt67yWQn6UJqzO5ds2zSDX4iYTmSxk4eUL8c7uo7mO_Jn7_hiU-FMlsZ7qoD4rdvTQ0lpzhTKtVSsRt2m8qOSlEWXrsX6WPXt4kVKPKQorlBFGdx6hNCZPOmJdqpd2A5Z8fwqKKl8jQEpiny-BIKtcLTvQlYlloVV64SfkIFZbGZE3PjIgqWKDXeymYT46',
  heroTruck:
    'https://lh3.googleusercontent.com/aida/ALJJyrCUzzhIP45QpmO3c-G-ZExWBO3uGCLjtkFJNqbrA3KQO8Q-9-po7C8-ugdCSCXPtLh70TWo6pCo-8PcsIe0igdbTj-SLUlMcILCHEGXGQLsS2eCMWRGNGGVz_hxHx9HvGIqnLry1y5dXeuUJ8OadSXaOfoMMXtBxsg6eB98_wIPk0GfL_Nb1kjV7GbILSaehJuHSrjIS1CNnhykGFdsse8TIAQhVqfkSfHuJ8EoMlmB65giamzZAkGKyf1t-GxN',
  serviceDomestic:
    'https://lh3.googleusercontent.com/aida/ALJJyrBHqXwboHr8xxLxOsZMyGE-L-IMM9MeXEby3xlwxnLb87XneXmN78L474jtVn4tP4qyvaAI9eJqB35z-CfKyrNCu-o5tOtoBea5g72sX3xw0KGaIAdbJXl2TYZTaSGrPq33JcEoaBn6-tf1EBOk8jsnl2K9XWUKZGULq3hx3KD5ZhaF1AuUY8j1zG76TR0_oGI4J20bdD0fly3_v8gNg5MG1a_-h3nZfrsedz8joKYK3hM6P8iMQPjyjMpe',
  serviceInternational:
    'https://lh3.googleusercontent.com/aida/ALJJyrDbWwXhIKVbHwcibRpQuM5RmbEeyYJjvewuVOjb9aiFZkAPnQpH9aD6FoIgki_oqoOj2SmTJnu8lpS1WEtPrXjKUxFTHD4R8AaylfhzJRCyGEFP7WgT4XvpYvCDEAj6QgxCyXy-Us7azXvQMa3Eamfz_215fQxqogsmUhRmH8N714AaPH6Avfj_J9pzfgs5XS3H_gt-e1loZDVC_5s2yiKf9rqIV9cjo9Ti1iRTNHme55w1flKwrbaortGKTi7Eeuw',
  serviceEcommerce:
    'https://lh3.googleusercontent.com/aida/ALJJyrBoG6_zxLr20khFuXtmfLQFc2D9HHyqlu917ZUqLppWS0kn72v5iORDsEdC-rg_e4OkAZaCNpVuQeMA1UYp9fr0JNZXdFPF4D9JxbHfJsylQgdxuSXrT8-BJnZrv5GYDgjIefaE9sW-jUC0--uoxn5rcRJ5Y94rVvTs7DBgv4wAkmdsR9T-VJ6ZuU0QpKlhfvAsf3tq3hKS1i8hzjCogY40iqOp84_acyd-DmmOZsnyOXrubfXhh4zoE3_k',
  serviceCargo:
    'https://lh3.googleusercontent.com/aida/ALJJyrCyj0xMlIPv3oApfyhKP5iXl41txy5MFLMebMsNDtSkS3Dq1OEbnvS1t6LrSvBF6RiHZk4m9kdclCVgv0hGb_xE5A9_xwSlYDkaejoTm3rMjSpeq894Hdt34vwhSaLJNLc4Qn8tWzDpsFJRd19i31GTPIeQLmmCHZ9XAOAc_fTBjpTYApneRRDu-WbthCjaJMz6NNDkAabU6vhAbfVp25zH0AY6fQhxwIpxBh3gMHnXPMyAMl9xSRx5',
  aboutHub:
    'https://lh3.googleusercontent.com/aida/ALJJyrC8tVrgR5We06LvSXQKxzBjjYoEFUzG9auRAvgTFvPdir5XrHgeifb48-17KxqxLfZaYcT63droJRU4d39ceYGi5RRZ6Vx60KZxzVWjj3wRO9ZlT7QChpaCUMqGroG2WA7ZHpBY6Mx_J8CnslLdgM8BWxb1vNd7S83lm9oPFMvksXqXhurGwQ0-otaMjPwZ5W4OAEbvyU8JQ9DV8ymR1vh5tZAzbdc4N63PdbvLr604VCp-RFVlXBUf-xk',
} as const;

export interface TrackingMilestone {
  state: 'completed' | 'current' | 'upcoming';
  stateLabel: string;
  timestamp: string;
  title: string;
  location: string;
}

export interface TrackingRecord {
  awb: string;
  route: string;
  eta: string;
  status: string;
  statusTone: 'success' | 'primary' | 'warning';
  statusIcon: string;
  milestones: TrackingMilestone[];
}

export const SAMPLE_TRACKING_RECORDS: Record<string, TrackingRecord> = {
  'MND-DEL-849201': {
    awb: 'MND-DEL-849201',
    route: 'Mumbai → Bengaluru',
    eta: '16 Dec 2026',
    status: 'In Transit (Sample)',
    statusTone: 'success',
    statusIcon: 'local_shipping',
    milestones: [
      {
        state: 'completed',
        stateLabel: 'Completed',
        timestamp: '13 Dec, 10:15',
        title: 'Pickup Completed',
        location: 'Andheri Hub, Mumbai',
      },
      {
        state: 'completed',
        stateLabel: 'Completed',
        timestamp: '13 Dec, 21:40',
        title: 'Dispatched from Origin',
        location: 'Mumbai Sortation Centre',
      },
      {
        state: 'current',
        stateLabel: 'Current Stage',
        timestamp: '14 Dec, 08:20',
        title: 'In Transit to Hub',
        location: 'En route to Bengaluru Hub',
      },
      {
        state: 'upcoming',
        stateLabel: 'Upcoming',
        timestamp: '16 Dec (Est.)',
        title: 'Out for Delivery',
        location: 'Destination Pincode',
      },
    ],
  },
  'MND-INT-302944': {
    awb: 'MND-INT-302944',
    route: 'New Delhi → Dubai, UAE',
    eta: '19 Dec 2026',
    status: 'Customs Cleared (Sample)',
    statusTone: 'primary',
    statusIcon: 'flight_takeoff',
    milestones: [
      {
        state: 'completed',
        stateLabel: 'Completed',
        timestamp: '12 Dec, 14:10',
        title: 'International Pickup',
        location: 'Okhla Export Desk, New Delhi',
      },
      {
        state: 'completed',
        stateLabel: 'Completed',
        timestamp: '13 Dec, 03:45',
        title: 'Airfreight Departed',
        location: 'IGI Cargo Terminal, DEL',
      },
      {
        state: 'current',
        stateLabel: 'Current Stage',
        timestamp: '14 Dec, 11:05',
        title: 'Customs Cleared',
        location: 'Dubai Gateway Hub, DXB',
      },
      {
        state: 'upcoming',
        stateLabel: 'Upcoming',
        timestamp: '19 Dec (Est.)',
        title: 'Final Mile Delivery',
        location: 'Destination Address, UAE',
      },
    ],
  },
};

export function getTrackingRecord(rawAwb: string): TrackingRecord {
  const clean = (rawAwb || 'MND-DEL-849201').trim().toUpperCase();
  if (SAMPLE_TRACKING_RECORDS[clean]) {
    return SAMPLE_TRACKING_RECORDS[clean];
  }
  return {
    awb: clean,
    route: 'Origin Hub → Destination (Sample)',
    eta: 'Estimated 3–5 Days (Sample)',
    status: 'Demo Preview State',
    statusTone: 'warning',
    statusIcon: 'package_2',
    milestones: [
      {
        state: 'completed',
        stateLabel: 'Completed',
        timestamp: 'Sample Scan',
        title: 'Booking Registered',
        location: 'MANAD Dispatch Desk',
      },
      {
        state: 'current',
        stateLabel: 'Current Stage',
        timestamp: 'In Progress',
        title: 'Carrier Assignment',
        location: 'Origin Sortation Facility',
      },
      {
        state: 'upcoming',
        stateLabel: 'Upcoming',
        timestamp: 'Scheduled',
        title: 'Linehaul Transit',
        location: 'Regional Transit Corridor',
      },
      {
        state: 'upcoming',
        stateLabel: 'Upcoming',
        timestamp: '3–5 Days (Est.)',
        title: 'Out for Delivery',
        location: 'Destination Pincode',
      },
    ],
  };
}

export interface ServiceItem {
  id: string;
  title: string;
  tag: string;
  description: string;
  icon: string;
  image?: string;
  imageAlt?: string;
  quoteType: ShipmentType;
  iconAccent?: 'primary' | 'secondary';
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'domestic-courier',
    title: 'Domestic Courier',
    tag: 'Pan-India',
    description: 'Fast and dependable parcel and document delivery across India.',
    icon: 'local_shipping',
    image: IMAGES.serviceDomestic,
    imageAlt: 'Domestic courier delivery executive handing over a parcel',
    quoteType: 'Parcel',
  },
  {
    id: 'international-courier',
    title: 'International Courier',
    tag: 'Global Shipping',
    description: 'International shipping solutions for documents, parcels and commercial consignments.',
    icon: 'flight_takeoff',
    image: IMAGES.serviceInternational,
    imageAlt: 'International air cargo aircraft loading shipping containers',
    quoteType: 'International',
  },
  {
    id: 'ecommerce-shipping',
    title: 'E-commerce Shipping',
    tag: 'D2C & Marketplaces',
    description: 'Shipping support for online sellers, D2C brands and marketplace businesses.',
    icon: 'shopping_bag',
    image: IMAGES.serviceEcommerce,
    imageAlt: 'Modern D2C e-commerce fulfillment and parcel packing hub',
    quoteType: 'Parcel',
  },
  {
    id: 'cargo-bulk',
    title: 'Cargo & Bulk Logistics',
    tag: 'Heavy & Commercial',
    description: 'Shipping solutions for business consignments and bulk cargo.',
    icon: 'forklift',
    image: IMAGES.serviceCargo,
    imageAlt: 'Palletized cargo and bulk logistics warehouse',
    quoteType: 'Cargo',
  },
  {
    id: 'business-courier',
    title: 'Business Courier Solutions',
    tag: 'SME & Corporate',
    description: 'Dedicated courier support for retailers, offices, SMEs and corporate clients.',
    icon: 'business_center',
    quoteType: 'Document',
    iconAccent: 'primary',
  },
  {
    id: 'reverse-logistics',
    title: 'Reverse Logistics',
    tag: 'Returns Coordination',
    description: 'Return pickup and reverse shipment coordination.',
    icon: 'assignment_return',
    quoteType: 'Parcel',
    iconAccent: 'secondary',
  },
];

export const WHY_CHOOSE_ITEMS = [
  {
    icon: 'compare_arrows',
    title: 'Multiple Courier Service Options',
    description:
      'Compare suitable carrier options based on route, shipment type, and urgency from a single desk.',
  },
  {
    icon: 'groups',
    title: 'Solutions for Individuals & Businesses',
    description:
      'Whether sending a single personal parcel or managing daily commercial dispatches, every order gets attention.',
  },
  {
    icon: 'public',
    title: 'Domestic & International Enquiries',
    description:
      'Seamless enquiry handling for both pan-India movements and cross-border document or parcel shipping.',
  },
  {
    icon: 'track_changes',
    title: 'Convenient Shipment Tracking Support',
    description:
      'Clear AWB tracking support and proactive status assistance from pickup through final delivery.',
  },
  {
    icon: 'inventory',
    title: 'Business & Bulk Shipping Coordination',
    description:
      'Structured pickup scheduling and consignment coordination for retailers, wholesalers, and corporate offices.',
  },
  {
    icon: 'support_agent',
    title: 'Personalised Customer Assistance',
    description:
      'Direct human support for packaging guidance, documentation queries, and shipment coordination.',
  },
];

export const COURIER_PARTNERS = [
  { name: 'DTDC', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'Blue Dart', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'Delhivery', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'DHL', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'FedEx', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'Aramex', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: 'XpressBees', subtitle: 'Prospective Partner Slot', isMore: false },
  { name: '+ Other Carriers', subtitle: 'Regional & Cargo', isMore: true },
];

export const WHO_WE_SERVE = [
  {
    icon: 'family_restroom',
    title: 'Individuals & Families',
    description: 'Send personal parcels, gifts, and important documents reliably across cities or overseas.',
  },
  {
    icon: 'storefront',
    title: 'Small Businesses & Retailers',
    description: 'Streamline daily shop dispatches, supplier samples, and regional customer deliveries.',
  },
  {
    icon: 'shopping_cart',
    title: 'E-commerce & Instagram Sellers',
    description: 'Coordinate order pickups, multi-carrier dispatch, and return logistics as your store scales.',
  },
  {
    icon: 'precision_manufacturing',
    title: 'Manufacturers & Distributors',
    description: 'Move bulk cartons, trade samples, and B2B consignments with structured cargo coordination.',
  },
  {
    icon: 'corporate_fare',
    title: 'Corporate & Enterprise Clients',
    description: 'Dedicated account assistance for recurring office couriers, multi-branch kits, and bulk freight.',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: 'edit_note',
    title: 'Share shipment details',
    description: 'Tell us your pickup and delivery pincodes, shipment type, and approximate weight.',
  },
  {
    step: '02',
    icon: 'fact_check',
    title: 'Get suitable courier options and a quote',
    description: 'Review available carrier options and transparent rate estimates tailored to your consignment.',
  },
  {
    step: '03',
    icon: 'local_shipping',
    title: 'Confirm shipment and arrange pickup',
    description: 'Approve your preferred option and schedule doorstep pickup from your home, store, or warehouse.',
  },
  {
    step: '04',
    icon: 'task_alt',
    title: 'Track shipment until delivery',
    description: 'Follow shipment progress with your AWB reference and dedicated support until safe delivery.',
  },
];

export const TESTIMONIALS = [
  {
    quote:
      '“[Sample Placeholder] Coordinating our daily D2C apparel dispatches became much simpler once we had a single desk to compare carrier options and arrange pickups.”',
    name: 'Sample D2C Seller',
    role: 'Placeholder Client Profile — Apparel Brand',
  },
  {
    quote:
      '“[Sample Placeholder] Responsive assistance for both urgent office documents and bulk carton movements to our regional distributors.”',
    name: 'Sample SME Operations Lead',
    role: 'Placeholder Client Profile — Distribution',
  },
  {
    quote:
      '“[Sample Placeholder] Clear guidance on international parcel documentation and smooth pickup coordination from our doorstep.”',
    name: 'Sample Individual Shipper',
    role: 'Placeholder Client Profile — International Parcel',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'How can I send a courier through MANAD?',
    answer:
      'Share your pickup pincode, delivery pincode, shipment type, and approximate weight through our Get a Quote form or WhatsApp enquiry. Our team will suggest suitable courier options and coordinate pickup.',
  },
  {
    question: 'Do you provide domestic courier services?',
    answer:
      'Yes. MANAD LOGISTIC SERVICES coordinates domestic document, parcel, and commercial consignments across India for individuals, retailers, and businesses.',
  },
  {
    question: 'Can I send international shipments?',
    answer:
      'Yes. We handle international shipping enquiries for documents, personal parcels, and commercial consignments, including guidance on basic dispatch requirements.',
  },
  {
    question: 'Do you support ecommerce sellers?',
    answer:
      'Yes. We support D2C brands, online stores, marketplace sellers, and Instagram businesses with forward dispatch and reverse pickup coordination.',
  },
  {
    question: 'How can I track my shipment?',
    answer:
      'Once your shipment is booked, you receive an AWB / tracking number. You can enter it in the Track Your Shipment section or reach out to our support desk for status updates.',
  },
  {
    question: 'Do you arrange pickup from my location?',
    answer:
      'Yes, pickup arrangement is coordinated based on your pickup pincode and chosen courier service option.',
  },
  {
    question: 'Can businesses request bulk shipping quotes?',
    answer:
      'Yes. Manufacturers, distributors, retailers, and corporate teams can submit bulk consignment or recurring dispatch enquiries through the quote form.',
  },
  {
    question: 'How can I contact customer support?',
    answer:
      'You can submit an enquiry using the Get a Quote form, use our WhatsApp enquiry link, or reach out via the contact details listed in the footer.',
  },
];
