export interface NavLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: NavLinkItem[];
}

export interface SocialLinkItem {
  platform: string;
  url: string;
}

export interface SiteSettings {
  id: number;
  brandName: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  seoTitle: string;
  seoDescription: string;
  navLinksJson: NavLinkItem[];
  footerLinksJson: FooterLinkGroup[];
  socialLinksJson: SocialLinkItem[];
  pricingVisible: boolean;
}

export interface PhoneMockupItem {
  title: string;
  subtitle: string;
  metric: string;
}

export interface HeroSettings {
  id: number;
  line1: string;
  line2Gradient: string;
  line3: string;
  paragraph: string;
  primaryBtnLabel: string;
  primaryBtnHref: string;
  secondaryBtnLabel: string;
  secondaryBtnHref: string;
  perksJson: string[];
  ratingScore: string;
  ratingLabel: string;
  phoneAppName: string;
  phoneStatLabel: string;
  phoneStatValue: string;
  phoneItemsJson: PhoneMockupItem[];
  floatingCardAppName: string;
  floatingCardText: string;
}

export interface OfferSettings {
  id: number;
  enabled: boolean;
  text: string;
  linkLabel: string;
  linkHref: string;
  endsAt: string | null;
}

export interface AppDownloadLink {
  label: string;
  url: string;
  iconKey: string;
  iconOnly?: boolean;
}

export interface AppItem {
  id: number;
  name: string;
  slug: string;
  category: string;
  shortDescription: string;
  iconKey: string;
  iconUrl: string | null;
  iconOnly?: boolean;
  accentColor: string;
  screenshotsJson: string[];
  appStoreUrl: string;
  playStoreUrl: string;
  downloadLinksJson?: AppDownloadLink[];
  featuredInHero: boolean;
  sortOrder: number;
}

export interface SectionItem {
  id: number;
  sectionType: 'how_we_work' | 'services' | 'faq';
  title: string;
  description: string;
  iconKey: string | null;
  stepLabel: string | null;
  sortOrder: number;
}

export interface PricingPlan {
  id: number;
  name: string;
  audience: string;
  price: string;
  period: string;
  description: string;
  featuresJson: string[];
  ctaLabel: string;
  ctaHref: string;
  highlighted: boolean;
  sortOrder: number;
}

export interface CustomPage {
  id: number;
  title: string;
  slug: string;
  subtitle: string;
  body: string;
  coverImage: string | null;
  showInNav: boolean;
  status: 'draft' | 'published';
  seoTitle: string;
  seoDescription: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPost {
  id: number;
  pageId: number | null;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage: string;
  authorName: string;
  authorAvatar: string | null;
  seoTitle: string;
  seoDescription: string;
  status: 'draft' | 'published' | 'scheduled';
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface MediaItem {
  id: number;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  createdAt: string;
}

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'editor';
  avatarUrl: string | null;
  hasPassword?: boolean;
  createdAt: string;
}

export interface PublicSiteData {
  siteSettings: SiteSettings;
  heroSettings: HeroSettings;
  offerSettings: OfferSettings;
  apps: AppItem[];
  howWeWork: SectionItem[];
  services: SectionItem[];
  faq: SectionItem[];
  pricingPlans: PricingPlan[];
  customPages: CustomPage[];
  latestPosts: BlogPost[];
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'editor';
}
