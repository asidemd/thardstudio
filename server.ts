import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { and, asc, count, desc, eq, isNotNull, lte, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  apps,
  blogPosts,
  contactMessages,
  heroSettings,
  mediaItems,
  offerSettings,
  pricingPlans,
  sectionsItems,
  siteSettings,
  siteVisits,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  escapeCsvCell,
  hashPassword,
  isSafeUrl,
  signSessionToken,
  verifyPassword,
} from './src/lib/security.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function safeHref(val: string): boolean {
  return isSafeUrl(val);
}

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(safeHref, { message: 'URL must start with /, #, mailto:, http://, or https://' });

// Helper for published posts filter
function publishedFilter() {
  const now = new Date();
  return or(
    eq(blogPosts.status, 'published'),
    and(eq(blogPosts.status, 'scheduled'), lte(blogPosts.publishedAt, now)),
  );
}

// ---------- SEO SITEMAP & ROBOTS ----------
app.get('/robots.txt', (req, res) => {
  const origin = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin.replace(/\/$/, '')}/sitemap.xml\n`,
  );
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    await ensureSeeded();
    const origin = (process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`).replace(
      /\/$/,
      '',
    );
    const posts = await db
      .select({ slug: blogPosts.slug, updatedAt: blogPosts.updatedAt })
      .from(blogPosts)
      .where(publishedFilter())
      .orderBy(desc(blogPosts.publishedAt));

    const urls = [
      `<url><loc>${origin}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${origin}/blog</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`,
      ...posts.map(
        (p) =>
          `<url><loc>${origin}/blog/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`,
      ),
    ];

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`,
      );
  } catch (error) {
    console.error('Sitemap generation failed:', error);
    res.status(500).send('Failed to generate sitemap');
  }
});

// ---------- PUBLIC API ----------
app.get('/api/public/site', async (_req, res) => {
  try {
    await ensureSeeded();
    const [
      [site],
      [hero],
      [offer],
      appRows,
      sectionRows,
      planRows,
      latestPosts,
    ] = await Promise.all([
      db.select().from(siteSettings).limit(1),
      db.select().from(heroSettings).limit(1),
      db.select().from(offerSettings).limit(1),
      db.select().from(apps).orderBy(asc(apps.sortOrder), asc(apps.id)),
      db.select().from(sectionsItems).orderBy(asc(sectionsItems.sortOrder), asc(sectionsItems.id)),
      db.select().from(pricingPlans).orderBy(asc(pricingPlans.sortOrder), asc(pricingPlans.id)),
      db
        .select()
        .from(blogPosts)
        .where(publishedFilter())
        .orderBy(desc(blogPosts.publishedAt))
        .limit(3),
    ]);

    res.json({
      siteSettings: site,
      heroSettings: hero,
      offerSettings: offer,
      apps: appRows,
      howWeWork: sectionRows.filter((s) => s.sectionType === 'how_we_work'),
      services: sectionRows.filter((s) => s.sectionType === 'services'),
      faq: sectionRows.filter((s) => s.sectionType === 'faq'),
      pricingPlans: planRows,
      latestPosts,
    });
  } catch (error) {
    console.error('Failed to load public site data:', error);
    res.status(500).json({ error: 'Unable to load website content. Please try again shortly.' });
  }
});

app.get('/api/public/blog', async (req, res) => {
  try {
    await ensureSeeded();
    const category = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
    const page = Math.max(1, Number(req.query['page'] || 1));
    const limit = Math.min(24, Math.max(1, Number(req.query['limit'] || 6)));
    const offset = (page - 1) * limit;

    const baseCondition = publishedFilter();
    const whereClause =
      category && category !== 'All'
        ? and(baseCondition, eq(blogPosts.category, category))
        : baseCondition;

    const [posts, [{ value: total }], catRows] = await Promise.all([
      db
        .select()
        .from(blogPosts)
        .where(whereClause)
        .orderBy(desc(blogPosts.publishedAt))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(blogPosts).where(whereClause),
      db
        .selectDistinct({ category: blogPosts.category })
        .from(blogPosts)
        .where(baseCondition)
        .orderBy(asc(blogPosts.category)),
    ]);

    res.json({
      posts,
      categories: catRows.map((c) => c.category),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error('Failed to load blog posts:', error);
    res.status(500).json({ error: 'Unable to load blog posts.' });
  }
});

app.get('/api/public/blog/:slug', async (req, res) => {
  try {
    await ensureSeeded();
    const slug = req.params['slug'] || '';
    const [post] = await db
      .select()
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, slug), publishedFilter()))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: 'Article not found' });
      return;
    }

    const relatedPosts = await db
      .select()
      .from(blogPosts)
      .where(and(publishedFilter(), ne(blogPosts.id, post.id)))
      .orderBy(desc(blogPosts.publishedAt))
      .limit(3);

    res.json({ post, relatedPosts });
  } catch (error) {
    console.error('Failed to load article:', error);
    res.status(500).json({ error: 'Unable to load article.' });
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(160),
  subject: z.string().trim().min(2, 'Please enter a subject').max(200),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
});

app.post('/api/public/contact', async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid form submission',
      });
      return;
    }

    const [created] = await db
      .insert(contactMessages)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
      })
      .returning();

    res.status(201).json({ message: 'Thank you! Your message has been received.', id: created.id });
  } catch (error) {
    console.error('Failed to save contact message:', error);
    res.status(500).json({ error: 'Unable to send message right now. Please try again.' });
  }
});

app.post('/api/public/visit', async (req, res) => {
  try {
    const rawPath = typeof req.body?.path === 'string' ? req.body.path.slice(0, 200) : '/';
    const rawRef =
      typeof req.body?.referrer === 'string' ? req.body.referrer.slice(0, 300) : null;
    await db.insert(siteVisits).values({ path: rawPath, referrer: rawRef });
    res.status(204).end();
  } catch {
    res.status(204).end();
  }
});

// ---------- AUTH ROUTES ----------
app.get('/api/auth/bootstrap-status', async (_req, res) => {
  try {
    await ensureSeeded();
    const hasPasscodeOverride = Boolean(process.env['ADMIN_PASSCODE']?.trim());
    const [{ value: passwordAdmins }] = await db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNotNull(users.passwordHash)));

    res.json({
      needsSetup: !hasPasscodeOverride && passwordAdmins === 0,
      hasPasscodeOverride,
    });
  } catch (error) {
    console.error('Bootstrap status failed:', error);
    res.status(500).json({ error: 'Failed to check admin setup status' });
  }
});

const setupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

app.post('/api/auth/setup', async (req, res) => {
  try {
    await ensureSeeded();
    if (process.env['ADMIN_PASSCODE']?.trim()) {
      res.status(403).json({ error: 'Setup is disabled when ADMIN_PASSCODE is configured.' });
      return;
    }

    const [{ value: passwordAdmins }] = await db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), isNotNull(users.passwordHash)));

    if (passwordAdmins > 0) {
      res.status(409).json({ error: 'Initial admin password has already been claimed.' });
      return;
    }

    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const [adminUser] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'admin',
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          name: parsed.data.name,
          passwordHash,
          role: 'admin',
          updatedAt: new Date(),
        },
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      });

    const role = adminUser.role === 'admin' ? 'admin' : 'editor';
    const token = signSessionToken({ userId: adminUser.id, email: adminUser.email, role });
    res.json({ token, user: { ...adminUser, role } });
  } catch (error) {
    console.error('Admin setup failed:', error);
    res.status(500).json({ error: 'Unable to complete admin setup.' });
  }
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSeeded();
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();

    if (envPasscode && parsed.data.password === envPasscode) {
      const [user] = await db
        .insert(users)
        .values({
          name: email.split('@')[0] || 'Studio Admin',
          email,
          role: 'admin',
        })
        .onConflictDoUpdate({
          target: users.email,
          set: { updatedAt: new Date() },
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        });

      const role = user.role === 'admin' ? 'admin' : 'editor';
      const token = signSessionToken({ userId: user.id, email: user.email, role });
      res.json({ token, user: { ...user, role } });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const role = user.role === 'admin' ? 'admin' : 'editor';
    const token = signSessionToken({ userId: user.id, email: user.email, role });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role },
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

// ---------- ADMIN DASHBOARD ----------
app.get('/api/admin/dashboard', requireAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const [
      [{ value: totalPosts }],
      [{ value: publishedPosts }],
      [{ value: totalMessages }],
      [{ value: unreadMessages }],
      [{ value: totalVisits }],
      [{ value: totalApps }],
      [{ value: totalMedia }],
      recentMessages,
      recentPosts,
    ] = await Promise.all([
      db.select({ value: count() }).from(blogPosts),
      db.select({ value: count() }).from(blogPosts).where(publishedFilter()),
      db.select({ value: count() }).from(contactMessages),
      db.select({ value: count() }).from(contactMessages).where(eq(contactMessages.isRead, false)),
      db.select({ value: count() }).from(siteVisits),
      db.select({ value: count() }).from(apps),
      db.select({ value: count() }).from(mediaItems),
      db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(5),
      db.select().from(blogPosts).orderBy(desc(blogPosts.updatedAt)).limit(5),
    ]);

    res.json({
      counts: {
        totalPosts,
        publishedPosts,
        totalMessages,
        unreadMessages,
        totalVisits,
        totalApps,
        totalMedia,
      },
      recentMessages,
      recentPosts,
    });
  } catch (error) {
    console.error('Dashboard fetch failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard stats.' });
  }
});

// ---------- SITE SETTINGS (ADMIN) ----------
const siteSettingsSchema = z.object({
  brandName: z.string().trim().min(1).max(80),
  tagline: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(500),
  logoUrl: safeUrlSchema.nullable(),
  seoTitle: z.string().trim().min(1).max(120),
  seoDescription: z.string().trim().min(1).max(260),
  pricingVisible: z.boolean(),
  navLinksJson: z.array(z.object({ label: z.string().trim().min(1), href: safeUrlSchema })),
  footerLinksJson: z.array(
    z.object({
      title: z.string().trim().min(1),
      links: z.array(z.object({ label: z.string().trim().min(1), href: safeUrlSchema })),
    }),
  ),
  socialLinksJson: z.array(z.object({ platform: z.string().trim().min(1), url: safeUrlSchema })),
});

app.get('/api/admin/site', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const [site] = await db.select().from(siteSettings).limit(1);
  res.json(site);
});

app.put('/api/admin/site', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = siteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings' });
      return;
    }
    const [existing] = await db.select().from(siteSettings).limit(1);
    const [updated] = await db
      .update(siteSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(siteSettings.id, existing.id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update site settings failed:', error);
    res.status(500).json({ error: 'Failed to update site settings' });
  }
});

// ---------- HERO SETTINGS (ADMIN) ----------
const heroSchema = z.object({
  line1: z.string().trim().min(1).max(80),
  line2Gradient: z.string().trim().min(1).max(80),
  line3: z.string().trim().min(1).max(80),
  paragraph: z.string().trim().min(1).max(500),
  primaryBtnLabel: z.string().trim().min(1).max(60),
  primaryBtnHref: safeUrlSchema,
  secondaryBtnLabel: z.string().trim().min(1).max(60),
  secondaryBtnHref: safeUrlSchema,
  perksJson: z.array(z.string().trim().min(1).max(60)).min(1).max(5),
  ratingScore: z.string().trim().min(1).max(30),
  ratingLabel: z.string().trim().min(1).max(60),
  phoneAppName: z.string().trim().min(1).max(60),
  phoneStatLabel: z.string().trim().min(1).max(60),
  phoneStatValue: z.string().trim().min(1).max(30),
  phoneItemsJson: z.array(
    z.object({
      title: z.string().trim().min(1).max(80),
      subtitle: z.string().trim().min(1).max(80),
      metric: z.string().trim().min(1).max(30),
    }),
  ),
  floatingCardAppName: z.string().trim().min(1).max(60),
  floatingCardText: z.string().trim().min(1).max(200),
});

app.get('/api/admin/hero', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const [hero] = await db.select().from(heroSettings).limit(1);
  res.json(hero);
});

app.put('/api/admin/hero', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = heroSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid hero data' });
      return;
    }
    const [existing] = await db.select().from(heroSettings).limit(1);
    const [updated] = await db
      .update(heroSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(heroSettings.id, existing.id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update hero failed:', error);
    res.status(500).json({ error: 'Failed to update hero settings' });
  }
});

// ---------- OFFER SETTINGS (ADMIN) ----------
const offerSchema = z.object({
  enabled: z.boolean(),
  text: z.string().trim().min(1).max(220),
  linkLabel: z.string().trim().min(1).max(60),
  linkHref: safeUrlSchema,
  endsAt: z.string().nullable().optional(),
});

app.get('/api/admin/offer', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const [offer] = await db.select().from(offerSettings).limit(1);
  res.json(offer);
});

app.put('/api/admin/offer', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = offerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid offer data' });
      return;
    }
    const [existing] = await db.select().from(offerSettings).limit(1);
    const endsAtDate = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
    const [updated] = await db
      .update(offerSettings)
      .set({
        enabled: parsed.data.enabled,
        text: parsed.data.text,
        linkLabel: parsed.data.linkLabel,
        linkHref: parsed.data.linkHref,
        endsAt: endsAtDate && !Number.isNaN(endsAtDate.getTime()) ? endsAtDate : null,
        updatedAt: new Date(),
      })
      .where(eq(offerSettings.id, existing.id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update offer failed:', error);
    res.status(500).json({ error: 'Failed to update offer bar' });
  }
});

// ---------- APPS MANAGER (ADMIN) ----------
const appItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(60),
  shortDescription: z.string().trim().min(1).max(300),
  iconKey: z.string().trim().min(1).max(40),
  iconUrl: safeUrlSchema.nullable().optional(),
  accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use hex color like #7c3aed'),
  screenshotsJson: z.array(safeUrlSchema).default([]),
  appStoreUrl: safeUrlSchema,
  playStoreUrl: safeUrlSchema,
  featuredInHero: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

app.get('/api/admin/apps', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const rows = await db.select().from(apps).orderBy(asc(apps.sortOrder), asc(apps.id));
  res.json(rows);
});

app.post('/api/admin/apps', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = appItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid app data' });
      return;
    }
    const [created] = await db
      .insert(apps)
      .values({ ...parsed.data, iconUrl: parsed.data.iconUrl || null })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Create app failed:', error);
    res.status(500).json({ error: 'Failed to create app (check if slug is unique)' });
  }
});

app.put('/api/admin/apps/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = appItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid app data' });
      return;
    }
    const [updated] = await db
      .update(apps)
      .set({ ...parsed.data, iconUrl: parsed.data.iconUrl || null })
      .where(eq(apps.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update app failed:', error);
    res.status(500).json({ error: 'Failed to update app' });
  }
});

app.delete('/api/admin/apps/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(apps).where(eq(apps.id, id));
    res.status(204).end();
  } catch (error) {
    console.error('Delete app failed:', error);
    res.status(500).json({ error: 'Failed to delete app' });
  }
});

app.post('/api/admin/apps/reorder', requireAuth, requireAdmin, async (req, res) => {
  try {
    const ids = z.array(z.number().int()).parse(req.body?.ids);
    await Promise.all(
      ids.map((id, idx) => db.update(apps).set({ sortOrder: idx + 1 }).where(eq(apps.id, id))),
    );
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Invalid reorder payload' });
  }
});

// ---------- SECTIONS MANAGER (How We Work, Services, FAQ) ----------
const sectionSchema = z.object({
  sectionType: z.enum(['how_we_work', 'services', 'faq']),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(800),
  iconKey: z.string().trim().max(40).nullable().optional(),
  stepLabel: z.string().trim().max(20).nullable().optional(),
  sortOrder: z.number().int().default(0),
});

app.get('/api/admin/sections', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(sectionsItems)
    .orderBy(asc(sectionsItems.sortOrder), asc(sectionsItems.id));
  res.json(rows);
});

app.post('/api/admin/sections', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = sectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid section item' });
      return;
    }
    const [created] = await db
      .insert(sectionsItems)
      .values({
        ...parsed.data,
        iconKey: parsed.data.iconKey || null,
        stepLabel: parsed.data.stepLabel || null,
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Create section failed:', error);
    res.status(500).json({ error: 'Failed to create section item' });
  }
});

app.put('/api/admin/sections/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = sectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid section item' });
      return;
    }
    const [updated] = await db
      .update(sectionsItems)
      .set({
        ...parsed.data,
        iconKey: parsed.data.iconKey || null,
        stepLabel: parsed.data.stepLabel || null,
      })
      .where(eq(sectionsItems.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update section failed:', error);
    res.status(500).json({ error: 'Failed to update section item' });
  }
});

app.delete('/api/admin/sections/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(sectionsItems).where(eq(sectionsItems.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

app.post('/api/admin/sections/reorder', requireAuth, requireAdmin, async (req, res) => {
  try {
    const ids = z.array(z.number().int()).parse(req.body?.ids);
    await Promise.all(
      ids.map((id, idx) =>
        db.update(sectionsItems).set({ sortOrder: idx + 1 }).where(eq(sectionsItems.id, id)),
      ),
    );
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Invalid reorder payload' });
  }
});

// ---------- PRICING MANAGER (ADMIN) ----------
const pricingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  audience: z.string().trim().min(1).max(120),
  price: z.string().trim().min(1).max(40),
  period: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(300),
  featuresJson: z.array(z.string().trim().min(1).max(140)).min(1),
  ctaLabel: z.string().trim().min(1).max(60),
  ctaHref: safeUrlSchema,
  highlighted: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

app.get('/api/admin/pricing', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(pricingPlans)
    .orderBy(asc(pricingPlans.sortOrder), asc(pricingPlans.id));
  res.json(rows);
});

app.post('/api/admin/pricing', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = pricingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid plan data' });
      return;
    }
    const [created] = await db.insert(pricingPlans).values(parsed.data).returning();
    res.status(201).json(created);
  } catch {
    res.status(500).json({ error: 'Failed to create plan' });
  }
});

app.put('/api/admin/pricing/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = pricingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid plan data' });
      return;
    }
    const [updated] = await db
      .update(pricingPlans)
      .set(parsed.data)
      .where(eq(pricingPlans.id, id))
      .returning();
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update plan' });
  }
});

app.delete('/api/admin/pricing/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(pricingPlans).where(eq(pricingPlans.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete plan' });
  }
});

// ---------- BLOG MANAGER (ADMIN & EDITOR) ----------
const blogSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  category: z.string().trim().min(1).max(60),
  excerpt: z.string().trim().min(10).max(400),
  content: z.string().trim().min(10),
  coverImage: safeUrlSchema,
  authorName: z.string().trim().min(1).max(80),
  authorAvatar: safeUrlSchema.nullable().optional(),
  seoTitle: z.string().trim().min(2).max(120),
  seoDescription: z.string().trim().min(2).max(260),
  status: z.enum(['draft', 'published', 'scheduled']),
  publishedAt: z.string().optional(),
});

app.get('/api/admin/blog', requireAuth, async (_req, res) => {
  await ensureSeeded();
  const rows = await db.select().from(blogPosts).orderBy(desc(blogPosts.updatedAt));
  res.json(rows);
});

app.post('/api/admin/blog', requireAuth, async (req, res) => {
  try {
    const parsed = blogSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data' });
      return;
    }
    const pubDate = parsed.data.publishedAt ? new Date(parsed.data.publishedAt) : new Date();
    const [created] = await db
      .insert(blogPosts)
      .values({
        ...parsed.data,
        authorAvatar: parsed.data.authorAvatar || null,
        publishedAt: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Create blog post failed:', error);
    res.status(500).json({ error: 'Failed to create post (ensure slug is unique)' });
  }
});

app.put('/api/admin/blog/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = blogSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data' });
      return;
    }
    const pubDate = parsed.data.publishedAt ? new Date(parsed.data.publishedAt) : new Date();
    const [updated] = await db
      .update(blogPosts)
      .set({
        ...parsed.data,
        authorAvatar: parsed.data.authorAvatar || null,
        publishedAt: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
        updatedAt: new Date(),
      })
      .where(eq(blogPosts.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update blog post failed:', error);
    res.status(500).json({ error: 'Failed to update post' });
  }
});

app.delete('/api/admin/blog/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(blogPosts).where(eq(blogPosts.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

// ---------- CONTACT MESSAGES (ADMIN) ----------
app.get('/api/admin/messages', requireAuth, requireAdmin, async (_req, res) => {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(contactMessages)
    .orderBy(desc(contactMessages.createdAt));
  res.json(rows);
});

app.patch('/api/admin/messages/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const isRead = Boolean(req.body?.isRead);
    const [updated] = await db
      .update(contactMessages)
      .set({ isRead })
      .where(eq(contactMessages.id, id))
      .returning();
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update message status' });
  }
});

app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(contactMessages).where(eq(contactMessages.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

app.get('/api/admin/messages/export', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt));
    const header = ['ID', 'Name', 'Email', 'Subject', 'Message', 'Status', 'Created At']
      .map(escapeCsvCell)
      .join(',');
    const lines = rows.map((r) =>
      [
        r.id,
        r.name,
        r.email,
        r.subject,
        r.message,
        r.isRead ? 'Read' : 'Unread',
        r.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    res
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="thard-studio-messages.csv"')
      .send([header, ...lines].join('\n'));
  } catch {
    res.status(500).json({ error: 'Failed to export CSV' });
  }
});

// ---------- MEDIA LIBRARY ----------
const ALLOWED_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const uploadMediaSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.string().trim(),
  dataBase64: z.string().min(10),
  altText: z.string().trim().min(1).max(200),
});

app.get('/api/admin/media', requireAuth, async (_req, res) => {
  await ensureSeeded();
  const rows = await db.select().from(mediaItems).orderBy(desc(mediaItems.createdAt));
  res.json(rows);
});

app.post('/api/admin/media', requireAuth, async (req, res) => {
  try {
    const parsed = uploadMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid upload payload' });
      return;
    }

    const ext = ALLOWED_MIME[parsed.data.mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file type. Use PNG, JPEG, WEBP, or GIF.' });
      return;
    }

    const base64Clean = parsed.data.dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'File exceeds 5MB maximum limit' });
      return;
    }

    const safeDiskName = `${crypto.randomUUID()}.${ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, safeDiskName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination' });
      return;
    }

    fs.writeFileSync(resolvedPath, buffer);
    const publicUrl = `/uploads/${safeDiskName}`;

    const [created] = await db
      .insert(mediaItems)
      .values({
        filename: parsed.data.filename,
        url: publicUrl,
        mimeType: parsed.data.mimeType,
        sizeBytes: buffer.byteLength,
        altText: parsed.data.altText,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('Upload failed:', error);
    res.status(500).json({ error: 'Failed to upload image' });
  }
});

app.delete('/api/admin/media/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const [item] = await db.select().from(mediaItems).where(eq(mediaItems.id, id)).limit(1);
    if (item && item.url.startsWith('/uploads/')) {
      const diskName = path.basename(item.url);
      const resolvedPath = path.resolve(UPLOADS_DIR, diskName);
      if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
        fs.unlinkSync(resolvedPath);
      }
    }
    await db.delete(mediaItems).where(eq(mediaItems.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete media item' });
  }
});

// ---------- USERS & ROLES (ADMIN) ----------
const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  role: z.enum(['admin', 'editor']),
  password: z.string().min(8).max(128).optional(),
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarUrl: users.avatarUrl,
      hasPassword: sql<boolean>`${users.passwordHash} IS NOT NULL`,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.id));
  res.json(rows);
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user payload' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = parsed.data.password ? hashPassword(parsed.data.password) : null;

    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email,
        role: parsed.data.role,
        passwordHash,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
      });

    res.status(201).json({ ...created, hasPassword: Boolean(passwordHash) });
  } catch (error) {
    console.error('Create user failed:', error);
    res.status(500).json({ error: 'Unable to create user (email may already exist)' });
  }
});

app.put('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data' });
      return;
    }

    const updateFields: Record<string, unknown> = {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      updatedAt: new Date(),
    };
    if (parsed.data.password) {
      updateFields['passwordHash'] = hashPassword(parsed.data.password);
    }

    const [updated] = await db
      .update(users)
      .set(updateFields)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
      });

    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (req.authUser?.id === id) {
      res.status(400).json({ error: 'You cannot delete your own active account.' });
      return;
    }
    await db.delete(users).where(eq(users.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// ---------- VITE DEV OR STATIC PRODUCTION ----------
async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Thard Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
