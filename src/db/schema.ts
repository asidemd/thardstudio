import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLinkItem[];
}

export interface SocialLinkItem {
  platform: string;
  url: string;
}

export interface PhoneMockupItem {
  title: string;
  subtitle: string;
  metric: string;
}

export interface AppDownloadLink {
  label: string;
  url: string;
  iconKey: string;
  iconOnly?: boolean;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('editor'), // 'admin' | 'editor'
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').notNull(),
  tagline: text('tagline').notNull(),
  description: text('description').notNull(),
  logoUrl: text('logo_url'),
  seoTitle: text('seo_title').notNull(),
  seoDescription: text('seo_description').notNull(),
  navLinksJson: jsonb('nav_links_json').$type<NavLinkItem[]>().notNull(),
  footerLinksJson: jsonb('footer_links_json').$type<FooterLinkGroup[]>().notNull(),
  socialLinksJson: jsonb('social_links_json').$type<SocialLinkItem[]>().notNull(),
  pricingVisible: boolean('pricing_visible').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const heroSettings = pgTable('hero_settings', {
  id: serial('id').primaryKey(),
  line1: text('line1').notNull(),
  line2Gradient: text('line2_gradient').notNull(),
  line3: text('line3').notNull(),
  paragraph: text('paragraph').notNull(),
  primaryBtnLabel: text('primary_btn_label').notNull(),
  primaryBtnHref: text('primary_btn_href').notNull(),
  secondaryBtnLabel: text('secondary_btn_label').notNull(),
  secondaryBtnHref: text('secondary_btn_href').notNull(),
  perksJson: jsonb('perks_json').$type<string[]>().notNull(),
  ratingScore: text('rating_score').notNull(),
  ratingLabel: text('rating_label').notNull(),
  phoneAppName: text('phone_app_name').notNull(),
  phoneStatLabel: text('phone_stat_label').notNull(),
  phoneStatValue: text('phone_stat_value').notNull(),
  phoneItemsJson: jsonb('phone_items_json').$type<PhoneMockupItem[]>().notNull(),
  floatingCardAppName: text('floating_card_app_name').notNull(),
  floatingCardText: text('floating_card_text').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const offerSettings = pgTable('offer_settings', {
  id: serial('id').primaryKey(),
  enabled: boolean('enabled').default(true).notNull(),
  text: text('text').notNull(),
  linkLabel: text('link_label').notNull(),
  linkHref: text('link_href').notNull(),
  endsAt: timestamp('ends_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const apps = pgTable('apps', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  shortDescription: text('short_description').default('').notNull(),
  iconKey: text('icon_key').notNull(),
  iconUrl: text('icon_url'),
  iconOnly: boolean('icon_only').default(false).notNull(),
  accentColor: text('accent_color').notNull(),
  screenshotsJson: jsonb('screenshots_json').$type<string[]>().notNull(),
  appStoreUrl: text('app_store_url').default('').notNull(),
  playStoreUrl: text('play_store_url').default('').notNull(),
  downloadLinksJson: jsonb('download_links_json').$type<AppDownloadLink[]>().default([]).notNull(),
  featuredInHero: boolean('featured_in_hero').default(true).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sectionsItems = pgTable('sections_items', {
  id: serial('id').primaryKey(),
  sectionType: text('section_type').notNull(), // 'how_we_work' | 'services' | 'faq'
  title: text('title').notNull(),
  description: text('description').notNull(),
  iconKey: text('icon_key'),
  stepLabel: text('step_label'),
  sortOrder: integer('sort_order').default(0).notNull(),
});

export const pricingPlans = pgTable('pricing_plans', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  audience: text('audience').notNull(),
  price: text('price').notNull(),
  period: text('period').notNull(),
  description: text('description').notNull(),
  featuresJson: jsonb('features_json').$type<string[]>().notNull(),
  ctaLabel: text('cta_label').notNull(),
  ctaHref: text('cta_href').notNull(),
  highlighted: boolean('highlighted').default(false).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
});

export const customPages = pgTable('custom_pages', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  subtitle: text('subtitle').notNull(),
  body: text('body').notNull().default(''),
  coverImage: text('cover_image'),
  showInNav: boolean('show_in_nav').default(true).notNull(),
  status: text('status').notNull().default('published'), // 'draft' | 'published'
  seoTitle: text('seo_title').notNull(),
  seoDescription: text('seo_description').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const blogPosts = pgTable('blog_posts', {
  id: serial('id').primaryKey(),
  pageId: integer('page_id').references(() => customPages.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  coverImage: text('cover_image').notNull(),
  authorName: text('author_name').notNull(),
  authorAvatar: text('author_avatar'),
  seoTitle: text('seo_title').notNull(),
  seoDescription: text('seo_description').notNull(),
  status: text('status').notNull().default('published'), // 'draft' | 'published' | 'scheduled'
  publishedAt: timestamp('published_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaItems = pgTable('media_items', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  url: text('url').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').default(0).notNull(),
  altText: text('alt_text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteVisits = pgTable('site_visits', {
  id: serial('id').primaryKey(),
  path: text('path').notNull(),
  referrer: text('referrer'),
  visitedAt: timestamp('visited_at').defaultNow().notNull(),
});
