import React from 'react';

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="w-full bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm animate-pulse">
      <div className="h-12 bg-gray-100 border-b border-gray-200" />
      <div className="divide-y divide-gray-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-center justify-between gap-4">
            <div className="w-1/4 h-4 bg-gray-200 rounded" />
            <div className="w-1/3 h-4 bg-gray-200 rounded" />
            <div className="w-1/6 h-4 bg-gray-200 rounded" />
            <div className="w-1/6 h-4 bg-gray-200 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
};
