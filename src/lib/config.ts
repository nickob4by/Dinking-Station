export interface SiteConfig {
  brandName: string;
  brandTagline: string;
  shortName: string;
  logo: string;
  defaultCurrency: string;
  defaultOpenTime: string;
  defaultCloseTime: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
}

export const siteConfig: SiteConfig = {
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME || 'Dinking Station',
  brandTagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE || 'Pickleball Court & Club',
  shortName: process.env.NEXT_PUBLIC_SHORT_NAME || 'Dinking Station',
  logo: process.env.NEXT_PUBLIC_LOGO || '/dinking-station-logo.png',
  defaultCurrency: process.env.NEXT_PUBLIC_CURRENCY || '₱',
  defaultOpenTime: process.env.NEXT_PUBLIC_DEFAULT_OPEN_TIME || '06:00',
  defaultCloseTime: process.env.NEXT_PUBLIC_DEFAULT_CLOSE_TIME || '23:00',
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'hello@dinkingstation.com',
  contactPhone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '0917-000-0000',
  address: process.env.NEXT_PUBLIC_ADDRESS || 'Dinking Station Pickleball Court',
};
