"use client";

import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { RadarFokusScore } from "./types";

interface RadarProfilCardProps {
  scores: RadarFokusScore[];
  maxScale?: number;
}

const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const RadarProfilCard: React.FC<RadarProfilCardProps> = ({
  scores,
  maxScale = 5,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [activeTooltip, setActiveTooltip] = useState<{
    label: string;
    diri: number;
    pihakLain: number;
  } | null>(null);

  const [highlightedSeries, setHighlightedSeries] = useState<
    "all" | "diri" | "pihakLain"
  >("all");

  // Geometry constants
  const MAX_RADIUS = 94;
  const MAX_SCORE = maxScale > 0 ? maxScale : 5;
  const NUM_AXES = Math.max(3, scores.length);

  const getAngle = (index: number) => {
    return -Math.PI / 2 + index * ((2 * Math.PI) / NUM_AXES);
  };

  const getCoordinates = (score: number, index: number) => {
    const angle = getAngle(index);
    const radius =
      (Math.max(0, Math.min(MAX_SCORE, score)) / MAX_SCORE) * MAX_RADIUS;
    const x = Math.round(radius * Math.cos(angle) * 10) / 10;
    const y = Math.round(radius * Math.sin(angle) * 10) / 10;
    return { x, y };
  };

  const getRingPoints = (fraction: number) => {
    const pts: string[] = [];
    for (let i = 0; i < NUM_AXES; i++) {
      const angle = getAngle(i);
      const r = MAX_RADIUS * fraction;
      const x = Math.round(r * Math.cos(angle) * 10) / 10;
      const y = Math.round(r * Math.sin(angle) * 10) / 10;
      pts.push(`${x},${y}`);
    }
    return pts.join(" ");
  };

  const getLabelPos = (index: number) => {
    const angle = getAngle(index);
    const r = MAX_RADIUS + 18;
    const x = Math.round(r * Math.cos(angle) * 10) / 10;
    const y = Math.round(r * Math.sin(angle) * 10) / 10;
    let anchor: "middle" | "start" | "end" = "middle";
    if (x > 18) anchor = "start";
    else if (x < -18) anchor = "end";
    return { x, y: y + (Math.abs(x) < 15 && y < 0 ? -4 : 4), anchor };
  };

  const diriPoints = scores
    .map((s, i) => {
      const { x, y } = getCoordinates(s.diri, i);
      return `${x},${y}`;
    })
    .join(" ");

  const pihakLainPoints = scores
    .map((s, i) => {
      const { x, y } = getCoordinates(s.pihakLain, i);
      return `${x},${y}`;
    })
    .join(" ");

  const ratedDiri = scores.filter((s) => s.diri > 0);
  const ratedPihakLain = scores.filter((s) => s.pihakLain > 0);

  const avgDiri =
    ratedDiri.length > 0
      ? (ratedDiri.reduce((sum, s) => sum + s.diri, 0) / ratedDiri.length)
          .toFixed(2)
          .replace(".", ",")
      : "—";

  const avgPihakLain =
    ratedPihakLain.length > 0
      ? (
          ratedPihakLain.reduce((sum, s) => sum + s.pihakLain, 0) /
          ratedPihakLain.length
        )
          .toFixed(2)
          .replace(".", ",")
      : "—";

  const ringSteps = MAX_SCORE <= 4 ? [1, 0.75, 0.5, 0.25] : [1, 0.8, 0.6, 0.4, 0.2];

  return (
    <section
      className="dhi-card dhi-radar-card"
      aria-label="Profil per fokus evaluasi"
    >
      <div className="dhi-card-header">
        <h2 className="dhi-card-title">Profil per fokus evaluasi</h2>
        <p className="dhi-card-subtitle">
          Perbandingan penilaian diri dengan penilaian pihak lain (skala 1–{MAX_SCORE})
        </p>
      </div>

      {scores.length === 0 ? (
        <div
          style={{
            padding: "40px 16px",
            textAlign: "center",
            color: "#94a3b8",
            fontSize: "13px",
          }}
        >
          Belum ada data fokus evaluasi untuk ditampilkan pada grafik radar.
        </div>
      ) : (
        <div className="dhi-radar-chart-area">
          <svg
            viewBox="0 0 340 256"
            className="dhi-radar-svg"
            aria-label="Grafik radar per fokus evaluasi"
          >
            <g transform="translate(170,132)">
              {/* Static Concentric Grid Rings (no re-jank on switch) */}
              {ringSteps.map((frac) => (
                <polygon
                  key={`ring-${frac}`}
                  points={getRingPoints(frac)}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
              ))}

              {/* Radial Axis Lines */}
              {Array.from({ length: NUM_AXES }).map((_, idx) => {
                const { x, y } = getCoordinates(MAX_SCORE, idx);
                return (
                  <line
                    key={`axis-${idx}`}
                    x1="0"
                    y1="0"
                    x2={x}
                    y2={y}
                    stroke={idx === 0 ? "#cbd5e1" : "#e2e8f0"}
                    strokeWidth="1"
                    strokeDasharray={idx === 0 ? "2 2" : undefined}
                  />
                );
              })}

              {/* Scale Labels along top axis */}
              {ringSteps.map((frac) => {
                const val = MAX_SCORE * frac;
                const y = -MAX_RADIUS * frac;
                return (
                  <text key={`scale-${frac}`} x="5" y={y} className="dhi-radar-scale-text">
                    {val.toFixed(1).replace(".", ",")}
                  </text>
                );
              })}

              {/* Polygon: Diri Sendiri */}
              {ratedDiri.length > 0 && (
                <motion.polygon
                  points={diriPoints}
                  fill="rgba(31,111,209,0.16)"
                  stroke="#0B2E59"
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
                  animate={{
                    opacity: highlightedSeries === "pihakLain" ? 0.25 : 1,
                    scale: 1,
                    strokeWidth: highlightedSeries === "diri" ? 2.5 : 1.8,
                  }}
                  transition={{ duration: 0.3, ease: EASE_SMOOTH }}
                />
              )}

              {/* Polygon: Pihak Lain */}
              {ratedPihakLain.length > 0 && (
                <motion.polygon
                  points={pihakLainPoints}
                  fill="none"
                  stroke="#D97706"
                  strokeDasharray="4 3"
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
                  animate={{
                    opacity: highlightedSeries === "diri" ? 0.25 : 1,
                    scale: 1,
                    strokeWidth: highlightedSeries === "pihakLain" ? 2.5 : 1.8,
                  }}
                  transition={{ duration: 0.3, delay: 0.04, ease: EASE_SMOOTH }}
                />
              )}

              {/* Dots: Diri Sendiri */}
              {scores.map((s, idx) => {
                if (s.diri <= 0) return null;
                const { x, y } = getCoordinates(s.diri, idx);
                return (
                  <motion.circle
                    key={`dot-diri-${s.id}`}
                    r="3.5"
                    fill="#0B2E59"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    style={{ cursor: "pointer" }}
                    animate={{
                      cx: x,
                      cy: y,
                      opacity: highlightedSeries === "pihakLain" ? 0.3 : 1,
                    }}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.45 }}
                    transition={{ duration: 0.25, ease: EASE_SMOOTH }}
                    onMouseEnter={() =>
                      setActiveTooltip({
                        label: s.label,
                        diri: s.diri,
                        pihakLain: s.pihakLain,
                      })
                    }
                    onMouseLeave={() => setActiveTooltip(null)}
                  />
                );
              })}

              {/* Dots: Pihak Lain */}
              {scores.map((s, idx) => {
                if (s.pihakLain <= 0) return null;
                const { x, y } = getCoordinates(s.pihakLain, idx);
                return (
                  <motion.circle
                    key={`dot-pihak-${s.id}`}
                    r="3.5"
                    fill="#D97706"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    style={{ cursor: "pointer" }}
                    animate={{
                      cx: x,
                      cy: y,
                      opacity: highlightedSeries === "diri" ? 0.3 : 1,
                    }}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.45 }}
                    transition={{ duration: 0.25, ease: EASE_SMOOTH }}
                    onMouseEnter={() =>
                      setActiveTooltip({
                        label: s.label,
                        diri: s.diri,
                        pihakLain: s.pihakLain,
                      })
                    }
                    onMouseLeave={() => setActiveTooltip(null)}
                  />
                );
              })}

              {/* Axis Category Labels */}
              {scores.map((s, idx) => {
                const pos = getLabelPos(idx);
                return (
                  <text
                    key={`label-${s.id}`}
                    x={pos.x}
                    y={pos.y}
                    textAnchor={pos.anchor}
                    fontSize="10.5"
                    fill="#334155"
                    fontWeight="600"
                  >
                    <title>{s.label}</title>
                    {s.shortLabel || s.label}
                  </text>
                );
              })}

              {/* Interactive Tooltip Overlay */}
              <AnimatePresence>
                {activeTooltip && (
                  <motion.g
                    transform="translate(0, -12)"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.14, ease: EASE_SMOOTH }}
                    style={{ pointerEvents: "none" }}
                  >
                    <rect
                      x="-92"
                      y="-30"
                      width="184"
                      height="40"
                      rx="8"
                      fill="#081A33"
                      opacity="0.96"
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="-16"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {activeTooltip.label.length > 28
                        ? `${activeTooltip.label.slice(0, 27)}…`
                        : activeTooltip.label}
                    </text>
                    <text
                      x="0"
                      y="-3"
                      textAnchor="middle"
                      fill="#93C5FD"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      Diri:{" "}
                      {activeTooltip.diri > 0
                        ? activeTooltip.diri.toFixed(2).replace(".", ",")
                        : "—"}{" "}
                      &bull; Pihak Lain:{" "}
                      {activeTooltip.pihakLain > 0
                        ? activeTooltip.pihakLain.toFixed(2).replace(".", ",")
                        : "—"}
                    </text>
                  </motion.g>
                )}
              </AnimatePresence>
            </g>
          </svg>
        </div>
      )}

      {/* Interactive Legend with Average Score Pills */}
      <div className="dhi-radar-legend">
        <button
          type="button"
          className={`dhi-legend-btn ${highlightedSeries === "diri" ? "active" : ""}`}
          onClick={() =>
            setHighlightedSeries((prev) => (prev === "diri" ? "all" : "diri"))
          }
          onMouseEnter={() => setHighlightedSeries("diri")}
          onMouseLeave={() => setHighlightedSeries("all")}
          title="Klik untuk menyorot penilaian diri sendiri"
        >
          <span className="dhi-legend-dot-navy" aria-hidden="true" />
          <span style={{ fontWeight: 600, color: "#0B2E59" }}>Diri sendiri</span>
          <span className="dhi-legend-score-pill">{avgDiri}</span>
        </button>

        <button
          type="button"
          className={`dhi-legend-btn ${highlightedSeries === "pihakLain" ? "active" : ""}`}
          onClick={() =>
            setHighlightedSeries((prev) =>
              prev === "pihakLain" ? "all" : "pihakLain"
            )
          }
          onMouseEnter={() => setHighlightedSeries("pihakLain")}
          onMouseLeave={() => setHighlightedSeries("all")}
          title="Klik untuk menyorot penilaian pihak lain"
        >
          <span className="dhi-legend-line-orange" aria-hidden="true" />
          <span style={{ fontWeight: 600, color: "#92400E" }}>Pihak lain (rata-rata)</span>
          <span className="dhi-legend-score-pill">{avgPihakLain}</span>
        </button>
      </div>
    </section>
  );
};
