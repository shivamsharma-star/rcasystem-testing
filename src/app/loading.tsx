import React from 'react';
import { GalleryGridSkeleton, ShimmerBlock } from '@/components/ui/Shimmer';

export default function RootLoading() {
  return (
    <div>
      <div className="bg-[#0F0F0E] py-20 border-b border-[#2A2823]">
        <div className="rca-container grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <ShimmerBlock className="h-3 w-48 opacity-20" />
            <ShimmerBlock className="h-14 w-5/6 opacity-20" />
            <ShimmerBlock className="h-5 w-2/3 opacity-15" />
          </div>
          <div className="lg:col-span-5">
            <ShimmerBlock className="aspect-[4/5] max-w-sm mx-auto opacity-20" />
          </div>
        </div>
      </div>
      <GalleryGridSkeleton count={6} />
    </div>
  );
}
