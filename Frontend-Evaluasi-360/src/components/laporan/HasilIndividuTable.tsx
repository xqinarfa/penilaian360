import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Info, Check, AlertCircle, Clock, ChevronRight, ChevronDown } from "lucide-react";
import { AlumniHasilIndividu } from "./types";

interface HasilIndividuTableProps {
  alumniList: AlumniHasilIndividu[];
  onSelectAlumni?: (alumni: AlumniHasilIndividu) => void;
}

export const HasilIndividuTable: React.FC<HasilIndividuTableProps> = ({
  alumniList,
  onSelectAlumni,
}) => {
  const router = useRouter();
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [alumniList.length, pageSize]);

  const totalItems = alumniList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const paginatedList = useMemo(
    () => alumniList.slice(startIndex, endIndex),
    [alumniList, startIndex, endIndex]
  );

  const handleRowClick = (item: AlumniHasilIndividu) => {
    if (onSelectAlumni) {
      onSelectAlumni(item);
    } else {
      router.push(`/laporan/detail-individu?id=${encodeURIComponent(item.id)}`);
    }
  };

  const renderKategoriBadge = (kategori: string) => {
    const k = kategori.toLowerCase();
    if (k === "sangat baik") {
      return <span className="hl-status-pill selesai">{kategori}</span>;
    }
    if (k === "baik") {
      return (
        <span className="hl-status-pill" style={{ background: "#e8f1fc", color: "#1f6fd1" }}>
          {kategori}
        </span>
      );
    }
    if (k === "cukup") {
      return (
        <span className="hl-status-pill" style={{ background: "#fef3c7", color: "#b45309" }}>
          {kategori}
        </span>
      );
    }
    if (k === "perlu perhatian" || k === "kurang") {
      return (
        <span className="hl-status-pill" style={{ background: "#fee2e2", color: "#b91c1c" }}>
          {kategori}
        </span>
      );
    }
    return (
      <span className="hl-status-pill" style={{ background: "#f1f5f9", color: "#64748b" }}>
        {kategori || "Belum Dinilai"}
      </span>
    );
  };

  const renderStatusBadge = (status: string) => {
    if (status === "Selesai") {
      return (
        <span className="hl-status-pill selesai">
          <Check size={12} strokeWidth={3} />
          Selesai
        </span>
      );
    }
    if (status === "Sebagian") {
      return (
        <span className="hl-status-pill sebagian">
          <AlertCircle size={12} strokeWidth={2.4} />
          Sebagian
        </span>
      );
    }
    return (
      <span className="hl-status-pill" style={{ background: "#f1f5f9", color: "#64748b" }}>
        <Clock size={12} strokeWidth={2.4} />
        {status || "Belum Mulai"}
      </span>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Info Callout */}
      <motion.div
        className="hl-info-callout"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Info size={16} style={{ color: "#1F6FD1", flexShrink: 0, marginTop: 2 }} />
        <p>
          Klik salah satu alumni untuk membuka <strong>laporan hasil individu lengkap</strong> dengan
          grafik radar, rincian per kategori penilai, dan kutipan hambatan.
        </p>
      </motion.div>

      {/* Main Table Card */}
      <div className="hl-card hl-table-card">
        <div style={{ overflowX: "auto" }}>
          <table className="hl-data-table">
            <thead>
              <tr>
                <th scope="col">ALUMNI</th>
                <th scope="col">PERIODE</th>
                <th scope="col" className="col-center">PENILAI</th>
                <th scope="col" className="col-center">INDEKS</th>
                <th scope="col">KATEGORI</th>
                <th scope="col">STATUS</th>
                <th scope="col" style={{ textAlign: "right", width: 130 }}>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "40px 16px", color: "#94a3b8" }}>
                    Tidak ada data alumni yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              ) : (
                paginatedList.map((item, idx) => (
                  <motion.tr
                    key={item.id}
                    onClick={() => handleRowClick(item)}
                    title={`Lihat detail laporan ${item.nama}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.04, 0.3),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <td>
                      <p className="hl-alumni-name">{item.nama}</p>
                      <p className="hl-alumni-nip">{item.nip}</p>
                      <p className="hl-alumni-jabatan">{item.jabatan}</p>
                    </td>

                    <td style={{ fontSize: "12.5px", color: "#334155" }}>
                      {item.periode}
                    </td>

                    <td className="col-center">
                      <span style={{ fontWeight: 600, color: "#1e293b", fontVariantNumeric: "tabular-nums" }}>
                        {item.penilaiSelesai}
                      </span>
                      <span style={{ color: "#94a3b8", fontSize: "11.5px" }}>
                        /{item.penilaiTotal}
                      </span>
                    </td>

                    <td className="col-center">
                      <span className="hl-index-number">
                        {item.indeks > 0 ? item.indeks.toFixed(2).replace(".", ",") : "—"}
                      </span>
                    </td>

                    <td>{renderKategoriBadge(item.kategoriNilai)}</td>

                    <td>{renderStatusBadge(item.status)}</td>

                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRowClick(item);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "5px 10px",
                          borderRadius: 7,
                          border: "1px solid #bfdbfe",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <span>Lihat Rekap</span>
                        <ChevronRight size={13} />
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="hl-table-pagination">
          <p className="hl-pagination-info">
            {totalItems === 0 ? (
              <>Menampilkan <strong>0</strong> alumni</>
            ) : (
              <>
                Menampilkan <strong>{startIndex + 1}–{endIndex}</strong> dari{" "}
                <strong>{totalItems}</strong> alumni
              </>
            )}
          </p>
          <div className="hl-pagination-controls">
            <div className="hl-select-wrapper" style={{ width: 110 }}>
              <select
                aria-label="Jumlah per halaman"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="hl-select-field"
                style={{ height: 32, fontSize: "12px", paddingLeft: 10, paddingRight: 28 }}
              >
                <option value={25}>25 / hal</option>
                <option value={50}>50 / hal</option>
                <option value={100}>100 / hal</option>
              </select>
              <ChevronDown size={14} className="hl-select-chevron" />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="hl-btn-page"
              >
                Sebelumnya
              </button>
              <motion.button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="hl-btn-page"
                whileHover={currentPage < totalPages ? { scale: 1.02 } : undefined}
                whileTap={currentPage < totalPages ? { scale: 0.98 } : undefined}
              >
                <span>Berikutnya</span>
                <ChevronRight size={13} />
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
