import React from 'react';
import { ShimmerBlock } from '@/components/ui/Shimmer';

export default function AdminLoading() {
  return (
    <div className="rca-container py-10 space-y-6">
      <ShimmerBlock className="h-10 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <ShimmerBlock key={i} className="h-28 w-full" />
        ))}
      </div>
      <ShimmerBlock className="h-96 w-full" />
    </div>
  );
}
