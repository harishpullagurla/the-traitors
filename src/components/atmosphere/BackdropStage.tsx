"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export type BackdropScene = "castle" | "night" | "roundtable";

const SCENE_CONFIG: Record<
  BackdropScene,
  { src: string; gradient: string; tint: string }
> = {
  castle: {
    src: "/images/bg-castle.png",
    gradient:
      "radial-gradient(ellipse at 50% 24%, rgba(201,162,75,0.13) 0%, rgba(15,61,46,0.16) 36%, rgba(9,10,13,0.92) 82%), linear-gradient(180deg, rgba(9,10,13,0.68) 0%, rgba(9,10,13,0.82) 55%, #090A0D 100%)",
    tint: "rgba(9,10,13,0.48)",
  },
  night: {
    src: "/images/bg-night-turret.png",
    gradient:
      "radial-gradient(ellipse at 50% 35%, rgba(15,61,46,0.34) 0%, rgba(10,16,14,0.82) 55%, #07080A 100%), linear-gradient(180deg, rgba(7,8,10,0.72) 0%, rgba(9,10,13,0.88) 100%)",
    tint: "rgba(6,12,10,0.58)",
  },
  roundtable: {
    src: "/images/bg-roundtable.png",
    gradient:
      "radial-gradient(ellipse at 50% 42%, rgba(201,162,75,0.16) 0%, rgba(20,22,27,0.72) 52%, #090A0D 94%), linear-gradient(180deg, rgba(9,10,13,0.74) 0%, rgba(9,10,13,0.86) 100%)",
    tint: "rgba(9,10,13,0.52)",
  },
};

export function BackdropStage({ scene }: { scene: BackdropScene }) {
  const [imageReady, setImageReady] = useState<Record<string, boolean>>({});
  const cfg = SCENE_CONFIG[scene];

  useEffect(() => {
    const img = new Image();
    img.onload = () => setImageReady((prev) => ({ ...prev, [cfg.src]: true }));
    img.onerror = () => setImageReady((prev) => ({ ...prev, [cfg.src]: false }));
    img.src = cfg.src;
  }, [cfg.src]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#090A0D]" aria-hidden="true">
      <AnimatePresence mode="wait">
        <motion.div
          key={scene}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          {imageReady[cfg.src] && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url('${cfg.src}')`,
                filter: "brightness(0.72) saturate(0.86)",
              }}
            />
          )}
          {/* Painterly chiaroscuro fallback & lighting glaze */}
          <div className="absolute inset-0" style={{ background: cfg.gradient }} />
          {/* Heavy cinematic corner vignette */}
          <div
            className="absolute inset-0"
            style={{
              boxShadow: "inset 0 0 180px 45px rgba(5, 6, 8, 0.92)",
            }}
          />
          {/* Subtle atmospheric architectural crest silhouette for non-image fallback */}
          {!imageReady[cfg.src] && (
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.06]">
              <svg viewBox="0 0 400 400" className="w-[460px] h-[460px]" fill="none">
                <circle cx="200" cy="200" r="170" stroke="#C9A24B" strokeWidth="1" />
                <circle cx="200" cy="200" r="154" stroke="#C9A24B" strokeWidth="0.6" strokeDasharray="4 6" />
                <path d="M200 22 L200 378 M22 200 L378 200" stroke="#C9A24B" strokeWidth="0.5" />
                <polygon points="200,52 246,200 200,348 154,200" stroke="#C9A24B" strokeWidth="0.8" />
              </svg>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
