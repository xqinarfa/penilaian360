"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Info } from "lucide-react";
import { RincianFokusItem, SelisihType } from "./types";

interface TabelRincianFokusProps {
  items: RincianFokusItem[];
  maxScale?: number;
}

const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const TabelRincianFokus: React.FC<TabelRincianFokusProps> = ({
  items,
  maxScale = 5,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const getBadgeClass = (type: SelisihType) => {
    switch (type) {
      case "pos-high":
        return "selisih selisih-pos-high";
      case "pos-low":
        return "selisih selisih-pos-low";
      case "neutral":
        return "selisih selisih-neutral";
      case "neg":
        return "selisih selisih-neg";
      default:
        return "selisih selisih-neutral";
    }
  };

  const formatScore = (val: number | null | undefined) => {
    if (val === null || val === undefined || val <= 0) {
      return <span style={{ color: "#94A3B8", fontWeight: 600 }}>-</span>;
    }
    return (
      <span className="dhi-tabular" style={{ color: "#334155" }}>
        {val.toFixed(2).replace(".", ",")}
      </span>
    );
  };

  const formatSelisih = (val: number) => {
    const prefix = val > 0 ? "+" : "";
    return `${prefix}${val.toFixed(2).replace(".", ",")}`;
  };

  return (
    <section
      className="dhi-card dhi-rincian-card"
      aria-label="Tabel Rincian per Fokus Evaluasi"
    >
      <div className="dhi-card-header">
        <h2 className="dhi-card-title">Rincian per fokus</h2>
        <p className="dhi-card-subtitle">
          Perbandingan skor pada skala 1,00 s.d. {maxScale},00
        </p>
      </div>

      <div className="dhi-table-responsive">
        <table className="dhi-table">
          <thead>
            <tr>
              <th scope="col">Fokus Evaluasi</th>
              <th scope="col" className="dhi-col-center" style={{ width: 54 }}>
                Diri
              </th>
              <th scope="col" className="dhi-col-center" style={{ width: 58 }}>
                Atasan
              </th>
              <th scope="col" className="dhi-col-center" style={{ width: 58 }}>
                Rekan
              </th>
              <th scope="col" className="dhi-col-center" style={{ width: 68 }}>
                Bawahan
              </th>
              <th scope="col" className="dhi-col-center" style={{ width: 78 }}>
                Pihak Lain <span style={{ color: "#94A3B8" }}>*</span>
              </th>
              <th scope="col" className="dhi-col-center" style={{ width: 78 }}>
                Selisih
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "32px 16px", color: "#94A3B8" }}>
                  Belum ada rincian fokus evaluasi di database.
                </td>
              </tr>
            ) : (
              items.map((row, idx) => {
                const hasSelisih = row.diri > 0 && row.pihakLain > 0;
                return (
                  <motion.tr
                    key={row.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.2,
                      delay: idx * 0.025,
                      ease: EASE_SMOOTH,
                    }}
                  >
                    <td style={{ fontWeight: 600, color: "#1E293B" }}>{row.fokus}</td>

                    <td className="dhi-col-center">{formatScore(row.diri)}</td>

                    <td className="dhi-col-center">{formatScore(row.atasan)}</td>

                    <td className="dhi-col-center">{formatScore(row.rekan)}</td>

                    <td className="dhi-col-center">{formatScore(row.bawahan)}</td>

                    <td className="dhi-col-center dhi-tabular dhi-td-bold">
                      {row.pihakLain > 0 ? (
                        row.pihakLain.toFixed(2).replace(".", ",")
                      ) : (
                        <span style={{ color: "#94A3B8", fontWeight: 600 }}>-</span>
                      )}
                    </td>

                    <td className="dhi-col-center">
                      {hasSelisih ? (
                        <span className={getBadgeClass(row.selisihType)}>
                          {formatSelisih(row.selisih)}
                        </span>
                      ) : (
                        <span style={{ color: "#94A3B8", fontWeight: 600 }}>-</span>
                      )}
                    </td>
                  </motion.tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Callout Informasi Kerahasiaan */}
      <div className="dhi-callout-info" role="note">
        <Info size={16} style={{ color: "#1E40AF", flexShrink: 0, marginTop: 1 }} />
        <div>
          <p>
            Kolom bertanda strip (-) menandakan belum ada penilaian masuk pada kategori tersebut atau masih dalam proses pengisian.
          </p>
          <p style={{ color: "#1E3A8A", fontSize: "11.5px" }}>
            * Nilai pihak lain dihitung otomatis dari rata-rata skor atasan, rekan kerja, dan bawahan yang sudah menyerahkan penilaian.
          </p>
        </div>
      </div>

      {/* Legend Selisih */}
      <div className="dhi-selisih-legend">
        <span style={{ fontWeight: 600, color: "#334155" }}>Keterangan selisih:</span>
        <span className="dhi-legend-group">
          <span
            className="selisih selisih-pos-high"
            style={{ minWidth: 0, padding: "2px 6px", fontSize: "10.5px" }}
          >
            &ge; +0,30
          </span>
          gap besar
        </span>
        <span className="dhi-legend-group">
          <span
            className="selisih selisih-pos-low"
            style={{ minWidth: 0, padding: "2px 6px", fontSize: "10.5px" }}
          >
            +0,10 s.d. +0,29
          </span>
          gap kecil
        </span>
        <span className="dhi-legend-group">
          <span
            className="selisih selisih-neutral"
            style={{ minWidth: 0, padding: "2px 6px", fontSize: "10.5px" }}
          >
            &plusmn; 0,10
          </span>
          netral
        </span>
        <span className="dhi-legend-group">
          <span
            className="selisih selisih-neg"
            style={{ minWidth: 0, padding: "2px 6px", fontSize: "10.5px" }}
          >
            &le; -0,10
          </span>
          di bawah
        </span>
      </div>
    </section>
  );
};
