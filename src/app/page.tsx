'use client'

import dynamic from 'next/dynamic';

const PixelRPG = dynamic(() => import('@/components/game/PixelRPG'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-screen bg-black flex items-center justify-center">
      <div className="text-center">
        <div className="text-4xl mb-4 animate-pulse">⭐</div>
        <p className="text-yellow-400 text-xs" style={{ fontFamily: "'Press Start 2P', monospace" }}>
          Loading Adventure...
        </p>
      </div>
    </div>
  ),
});

export default function Home() {
  return <PixelRPG />;
}
