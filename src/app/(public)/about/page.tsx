import * as React from 'react';
import type { Metadata } from 'next';
import { createAdminClient } from '@/lib/supabase/admin';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import {
  AboutView,
  type AboutLiveStats,
  type PublicLeaderCard,
} from '@/components/about/about-view';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'हमारे बारे में (About Us)',
  description:
    'Khabar Cut News (खबर कट) का परिचय, नेतृत्व टीम, सम्पादकीय मिशन, मूल्य और स्वतंत्र व सत्यापित पत्रकारिता के सिद्धांत।',
  alternates: {
    canonical: `${siteConfig.url}/about`,
  },
  openGraph: {
    title: 'हमारे बारे में',
    description: 'Khabar Cut की नेतृत्व टीम, मिशन और विश्वसनीय पत्रकारिता मानक।',
    url: `${siteConfig.url}/about`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — हमारे बारे में' }],
  },
};

interface LeaderQueryRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  is_verified: boolean;
  role:
    | { name: string; slug: string; level: number }
    | Array<{ name: string; slug: string; level: number }>
    | null;
}

export default async function AboutPage() {
  const supabase = createAdminClient();

  const [leadersRes, articlesRes, statesRes, districtsRes, categoriesRes] =
    await Promise.all([
      supabase
        .from('users')
        .select('id, full_name, avatar_url, bio, is_verified, role:role_id(name, slug, level)')
        .is('deleted_at', null)
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
      supabase
        .from('articles')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null),
      supabase
        .from('states')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .is('deleted_at', null),
      supabase
        .from('districts')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .is('deleted_at', null),
      supabase
        .from('categories')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .is('deleted_at', null),
    ]);

  const leaders: PublicLeaderCard[] = ((leadersRes.data || []) as LeaderQueryRow[])
    .map((u) => {
      const roleObj = Array.isArray(u.role) ? u.role[0] : u.role;
      return {
        id: u.id,
        fullName: u.full_name,
        avatarUrl: u.avatar_url || null,
        bio: u.bio || null,
        isVerified: Boolean(u.is_verified),
        roleSlug: roleObj?.slug || '',
        roleName: roleObj?.name || 'Leadership',
        level: roleObj?.level ?? 99,
      };
    })
    .filter((u) => u.level <= 3)
    .sort((a, b) => a.level - b.level)
    .map(({ level: _level, ...rest }) => {
      void _level;
      return rest;
    });

  const stats: AboutLiveStats = {
    publishedArticles: articlesRes.count ?? 0,
    activeStates: statesRes.count ?? 0,
    activeDistricts: districtsRes.count ?? 0,
    activeCategories: categoriesRes.count ?? 0,
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'हमारे बारे में', item: `${siteConfig.url}/about` },
    ],
  };

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: siteConfig.name,
    url: siteConfig.url,
    logo: `${siteConfig.url}/logo.png`,
    foundingDate: siteConfig.foundingDate,
    email: siteConfig.publisherEmail,
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.publisherAddress,
      addressCountry: 'IN',
    },
    publishingPrinciples: `${siteConfig.url}/editorial-policy`,
    correctionsPolicy: `${siteConfig.url}/correction-policy`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(orgJsonLd) }}
      />
      <AboutView leaders={leaders} stats={stats} />
    </>
  );
}
