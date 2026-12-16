import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, BookOpen, Clock } from 'lucide-react';
import { getJournalPosts } from '@/lib/firebase/repository';
import { ShareArticleButton } from '@/components/journal/ShareArticleButton';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { resolveMediaUrl } from '@/lib/mediaUrl';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const posts = await getJournalPosts(false);
  const post = posts.find((p) => p.slug === slug);
  if (!post) return { title: 'Article Not Found' };

  return {
    title: post.seo.title || post.title,
    description: post.seo.description || post.excerpt,
    alternates: { canonical: `/journal/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.seo.title || post.title,
      description: post.seo.description || post.excerpt,
      publishedTime: post.publishedAt,
      authors: [post.author],
      images: [post.coverImage],
    },
  };
}

function isVideoMedia(url: string, kind?: string): boolean {
  return kind === 'video' || /^data:video\//i.test(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

export default async function JournalArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const posts = await getJournalPosts(false);
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.seo.description || post.excerpt,
    image: post.coverImage,
    datePublished: post.publishedAt,
    author: { '@type': 'Person', name: post.author },
    publisher: { '@type': 'Organization', name: 'Richa Chandrawanshi Arts' },
    mainEntityOfPage: `${siteUrl}/journal/${post.slug}`,
  };

  const paragraphs = post.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const wordCount = post.body.trim().split(/\s+/).filter(Boolean).length;
  const readMins = Math.max(1, Math.ceil(wordCount / 180));
  const extraMedia = (post.media || []).filter((m) => m.url && m.url !== post.coverImage);
  const relatedPosts = posts.filter((p) => p.id !== post.id).slice(0, 3);

  return (
    <article className="bg-[var(--rca-canvas)] pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      {/* Editorial Split Header Banner (keeps cover artwork proportional & never oversized) */}
      <header className="border-b border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] py-10 md:py-16">
        <div className="rca-container max-w-6xl">
          <Link
            href="/journal"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-4 py-1.5 font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)] hover:text-[var(--rca-ink)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Studio Journal</span>
          </Link>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className={post.coverImage ? 'lg:col-span-7 space-y-5' : 'lg:col-span-10 space-y-5'}>
              <div className="flex flex-wrap items-center gap-3 font-ui text-[11px] uppercase tracking-[0.18em]">
                <span className="rounded-full border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] px-3 py-1 text-[var(--rca-gold-text)] font-medium">
                  {post.category}
                </span>
                <span className="text-[var(--rca-ink-muted)]">{post.publishedAt}</span>
                <span className="inline-flex items-center gap-1 text-[var(--rca-ink-muted)]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{readMins} min read</span>
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] text-[var(--rca-ink)] leading-[1.08]">
                {post.title}
              </h1>

              {post.excerpt && (
                <p className="text-base sm:text-lg leading-relaxed text-[var(--rca-ink-secondary)] max-w-2xl">
                  {post.excerpt}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--rca-border)]/80">
                <p className="font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-ink-secondary)]">
                  By <strong className="text-[var(--rca-ink)]">{post.author}</strong>
                </p>
                <ShareArticleButton title={post.title} />
              </div>
            </div>

            {post.coverImage && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-3 shadow-sm">
                  <div className="relative aspect-[4/3] max-h-[360px] w-full overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] flex items-center justify-center">
                    {isVideoMedia(post.coverImage) ? (
                      <video
                        src={resolveMediaUrl(post.coverImage)}
                        controls
                        playsInline
                        className="h-full w-full object-contain bg-black"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(post.coverImage)}
                        alt={post.coverAlt || post.title}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Focused, Comfortable Reading Column */}
      <div className="rca-container max-w-3xl pt-12 md:pt-16">
        <div className="space-y-6 text-base sm:text-[1.125rem] leading-[1.85] text-[var(--rca-ink-secondary)]">
          {paragraphs.map((p, idx) => (
            <p
              key={idx}
              className={
                idx === 0
                  ? 'first-letter:float-left first-letter:mr-3 first-letter:font-display first-letter:text-5xl first-letter:leading-none first-letter:text-[var(--rca-gold-text)]'
                  : ''
              }
            >
              {p}
            </p>
          ))}
        </div>

        {/* Additional Journal Photos & Videos Gallery */}
        {extraMedia.length > 0 && (
          <section className="mt-14 pt-10 border-t border-[var(--rca-border)] space-y-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--rca-gold-text)]" />
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                Gallery &amp; Process Media
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {extraMedia.map((item, idx) => (
                <figure
                  key={`${item.url.slice(0, 32)}-${idx}`}
                  className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-2.5 shadow-xs overflow-hidden"
                >
                  <div className="aspect-[4/3] max-h-[300px] rounded-xl bg-[var(--rca-surface-muted)] overflow-hidden flex items-center justify-center">
                    {isVideoMedia(item.url, item.kind) ? (
                      <video
                        src={resolveMediaUrl(item.url)}
                        controls
                        playsInline
                        className="h-full w-full object-contain bg-black"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(item.url)}
                        alt={item.alt || `${post.title} media ${idx + 1}`}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  {item.alt && item.alt !== post.title && (
                    <figcaption className="px-2 pt-2.5 pb-1 text-xs text-[var(--rca-ink-muted)]">
                      {item.alt}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Commission CTA Card */}
        <div className="mt-14 rounded-2xl border border-[var(--rca-gold)]/40 bg-[var(--rca-canvas-warm)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
              Studio Dialogue
            </p>
            <h3 className="font-display text-2xl text-[var(--rca-ink)]">
              Commission or Acquire an Original Piece
            </h3>
          </div>
          <Link
            href="/order-request"
            className="rca-btn-primary rounded-full px-6 py-3 text-xs shrink-0"
          >
            <span>Request Consultation</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Continue Reading */}
      {relatedPosts.length > 0 && (
        <section className="rca-container max-w-6xl mt-16 pt-12 border-t border-[var(--rca-border)] space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
              More from Studio Journal
            </h2>
            <Link
              href="/journal"
              className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)] hover:underline"
            >
              All Essays →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((rp) => (
              <Link
                key={rp.id}
                href={`/journal/${rp.slug}`}
                className="group rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-3.5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md transition-all"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-3">
                  <GalleryImage
                    src={rp.coverImage || '/images/gallery-lotus.svg'}
                    alt={rp.coverAlt || rp.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover gallery-card-media"
                  />
                </div>
                <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                  {rp.category}
                </p>
                <h3 className="mt-1 font-display text-xl text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors line-clamp-2">
                  {rp.title}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
