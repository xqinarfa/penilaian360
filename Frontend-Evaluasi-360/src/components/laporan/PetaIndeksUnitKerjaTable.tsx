import React from "react";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { UnitKerjaHeatmapRow } from "./types";

interface PetaIndeksUnitKerjaTableProps {
  data: UnitKerjaHeatmapRow[];
  maxScale?: number;
}

export const PetaIndeksUnitKerjaTable: React.FC<PetaIndeksUnitKerjaTableProps> = ({
  data,
  maxScale = 5,
}) => {
  const highThreshold = maxScale <= 4 ? 3.25 : 4.2;
  const midThreshold = maxScale <= 4 ? 2.75 : 3.4;
  const lowThreshold = maxScale <= 4 ? 2.5 : 2.6;

  const getHeatmapStyle = (val: number) => {
    if (!val || val <= 0) {
      return { background: "#F1F5F9", color: "#94A3B8" };
    }
    if (val >= highThreshold) {
      return { background: "#1F6FD1", color: "#ffffff" };
    }
    if (val >= midThreshold) {
      return { background: "#B8D4F0", color: "#0B2E59" };
    }
    if (val >= lowThreshold) {
      return { background: "#E3EEF9", color: "#0B2E59" };
    }
    return { background: "#FEE2E2", color: "#B91C1C" };
  };

  const renderCell = (val: number) => (
    <motion.div
      className="heat-cell"
      style={getHeatmapStyle(val)}
      whileHover={{ scale: 1.08 }}
      transition={{ type: "spring", stiffness: 450, damping: 20 }}
    >
      {val > 0 ? val.toFixed(2).replace(".", ",") : "—"}
    </motion.div>
  );

  return (
    <section className="hl-card hl-heatmap-card" aria-label="Peta Indeks per Unit Kerja">
      {/* Header */}
      <div className="hl-heatmap-header">
        <div>
          <h2 className="hl-section-title">Peta indeks per unit kerja</h2>
          <p className="hl-section-subtitle">
            Rata-rata penilaian pihak lain (skala 1–{maxScale}) · sel lebih gelap = indeks lebih tinggi
          </p>
        </div>
        <div className="hl-heatmap-legend">
          <span className="hl-heatmap-legend-item">
            <span className="hl-legend-color-box" style={{ background: "#1F6FD1" }} />
            &ge; {highThreshold.toFixed(2).replace(".", ",")}
          </span>
          <span className="hl-heatmap-legend-item">
            <span className="hl-legend-color-box" style={{ background: "#B8D4F0" }} />
            {midThreshold.toFixed(2).replace(".", ",")}–{(highThreshold - 0.01).toFixed(2).replace(".", ",")}
          </span>
          <span className="hl-heatmap-legend-item">
            <span className="hl-legend-color-box" style={{ background: "#E3EEF9" }} />
            {lowThreshold.toFixed(2).replace(".", ",")}–{(midThreshold - 0.01).toFixed(2).replace(".", ",")}
          </span>
          <span className="hl-heatmap-legend-item">
            <span className="hl-legend-color-box" style={{ background: "#FEE2E2" }} />
            &lt; {lowThreshold.toFixed(2).replace(".", ",")}
          </span>
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table className="hl-data-table">
          <thead>
            <tr>
              <th scope="col">Unit Kerja</th>
              <th scope="col" className="col-center">Fokus 1</th>
              <th scope="col" className="col-center">Fokus 2</th>
              <th scope="col" className="col-center">Fokus 3</th>
              <th scope="col" className="col-center">Fokus 4</th>
              <th scope="col" className="col-center">Fokus 5</th>
              <th scope="col" className="col-center">Rata-rata</th>
              <th scope="col" style={{ textAlign: "right" }}>Alumni</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "36px 16px", color: "#94a3b8" }}>
                  Belum ada data unit kerja alumni di database.
                </td>
              </tr>
            ) : (
              data.map((row) => {
                if (row.isUnderThreshold) {
                  return (
                    <tr key={row.id}>
                      <td style={{ fontStyle: "italic", color: "#94a3b8" }}>
                        {row.unitKerja}
                      </td>
                      <td colSpan={5} className="col-center">
                        <span style={{ fontSize: "11.5px", color: "#94a3b8", fontStyle: "italic" }}>
                          Belum ada nilai masuk (minimal 3 alumni per unit untuk agregasi penuh)
                        </span>
                      </td>
                      <td className="col-center">
                        <span style={{ fontSize: "12px", color: "#94a3b8" }}>—</span>
                      </td>
                      <td style={{ textAlign: "right", color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>
                        {row.alumniCount}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 500, color: "#1e293b" }}>{row.unitKerja}</td>
                    <td className="col-center">{renderCell(row.relevansi)}</td>
                    <td className="col-center">{renderCell(row.dukungan)}</td>
                    <td className="col-center">{renderCell(row.sikap)}</td>
                    <td className="col-center">{renderCell(row.ketepatan)}</td>
                    <td className="col-center">{renderCell(row.manfaat)}</td>
                    <td className="col-center">{renderCell(row.rataRata)}</td>
                    <td style={{ textAlign: "right", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                      {row.alumniCount}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Privacy threshold note */}
      <div className="hl-privacy-notice-box">
        <ShieldCheck size={16} style={{ color: "#1F6FD1", flexShrink: 0, marginTop: 1 }} />
        <span>
          Rekapitulasi unit kerja dihitung langsung dari data penilaian pihak lain di database PostgreSQL.
          Ambang batas agregasi penuh adalah <strong style={{ color: "#1e293b" }}>3 alumni</strong> per unit untuk menjaga kerahasiaan penilai.
        </span>
      </div>
    </section>
  );
};
