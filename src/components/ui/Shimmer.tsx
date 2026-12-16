import React from 'react';

export function ShimmerBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rca-shimmer ${className}`} />;
}

export function GalleryGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="rca-container py-14 md:py-20 space-y-10">
      <div className="space-y-3 max-w-xl">
        <ShimmerBlock className="h-3 w-36" />
        <ShimmerBlock className="h-10 w-80 max-w-full" />
        <ShimmerBlock className="h-4 w-full" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="space-y-4">
            <ShimmerBlock className="aspect-[4/5] w-full border border-[var(--rca-border)]" />
            <ShimmerBlock className="h-3 w-24" />
            <ShimmerBlock className="h-6 w-3/4" />
            <ShimmerBlock className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArtworkDetailSkeleton() {
  return (
    <div className="rca-container py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
      <div className="lg:col-span-7 space-y-4">
        <ShimmerBlock className="aspect-[4/5] w-full" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <ShimmerBlock key={i} className="aspect-square w-full" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-5 space-y-5">
        <ShimmerBlock className="h-3 w-32" />
        <ShimmerBlock className="h-12 w-4/5" />
        <ShimmerBlock className="h-24 w-full" />
        <ShimmerBlock className="h-12 w-full" />
        <ShimmerBlock className="h-14 w-full" />
      </div>
    </div>
  );
}
