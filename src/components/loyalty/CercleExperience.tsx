"use client";

import { useState } from "react";
import type { Design } from "@/lib/loyalty/model";
import { Preview } from "./Studio";
import {
  barbeBlancheBlack,
  barbeCercleVerso
} from "@/lib/loyalty/barbe-blanche";

export default function CercleExperience({
  front = barbeBlancheBlack,
  stamps = 0,
  en = false,
}: { front?: Design; stamps?: number; en?: boolean } = {}) {
  const progress = Math.max(0, Math.floor(stamps)) % 10;
  const back: Design = {
    ...barbeCercleVerso,
    layers: barbeCercleVerso.layers.map(l => {
      const index = l.kind === "text" ? Number(l.value) : NaN;
      if (Number.isInteger(index) && index >= 1 && index <= progress)
        return { ...l, value: "✓", fill: "#242622" };
      if (l.kind === "ellipse" && l.w === 61) {
        const i = Math.round((l.x - 81) / 90) + 5 * Math.round((l.y - 196) / 90);
        if (i >= 0 && i < progress) return { ...l, fill: "#D8C8A8" };
      }
      return l;
    }),
  };
  const [flipped, setFlipped] = useState(false);

  return (
    <section className="cercle-experience">
      <button
        type="button"
        className="cercle-stage"
        onClick={() => setFlipped(v => !v)}
        aria-label={en ? "Flip Le Cercle card" : "Retourner la carte Le Cercle"}
        aria-pressed={flipped}
      >
        <span className={
          "cercle-card" + (flipped ? " is-flipped" : "")
        }>
          <span className="cercle-face cercle-front">
            <Preview doc={front} />
          </span>
          <span className="cercle-face cercle-back">
            <Preview doc={back} />
          </span>
        </span>
      </button>

      <p className="cercle-caption">
        {en ? (flipped ? "Back · Tap to flip" : "Front · Tap to flip") : (flipped ? "Verso · Toucher pour retourner" : "Recto · Toucher pour retourner")}
      </p>

      <style jsx>{`
        .cercle-experience {
          width: 100%;
          max-width: 640px;
          margin: 24px auto;
        }

        .cercle-stage {
          display: block;
          width: 100%;
          aspect-ratio: 5 / 3;
          perspective: 1400px;
          background: transparent;
          border: 0;
          padding: 0;
          cursor: pointer;
        }

        .cercle-card {
          position: relative;
          display: block;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          transition: transform 900ms
            cubic-bezier(.22,.61,.36,1);
        }

        .cercle-card.is-flipped {
          transform: rotateY(180deg);
        }

        .cercle-face {
          position: absolute;
          inset: 0;
          display: block;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          border-radius: 4% / 7%;
          overflow: hidden;
          box-shadow: 0 12px 28px #0002;
        }

        .cercle-back {
          transform: rotateY(180deg);
        }

        .cercle-face::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(
            115deg,
            transparent 35%,
            rgba(255,245,220,.12) 49%,
            transparent 63%
          );
          transform: translateX(-110%);
          transition: transform 1.4s ease;
        }

        .cercle-stage:hover .cercle-face::after {
          transform: translateX(110%);
        }

        .cercle-caption {
          text-align: center;
          font-size: 11px;
          letter-spacing: .08em;
          opacity: .65;
          margin-top: 18px;
        }

        @media (prefers-reduced-motion: reduce) {
          .cercle-card,
          .cercle-face::after {
            transition: none;
          }
        }
      `}</style>
    </section>
  );
}
