"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import "./laporan.css";
import {
  EMPTY_REKAP_STATS,
  LaporanRekapResponse,
  RekapFilterOptions,
} from "./types";
import { LaporanHeader } from "./LaporanHeader";
import { LaporanTabs, LaporanActiveTab } from "./LaporanTabs";
import { RekapFilterBar } from "./RekapFilterBar";
import { RekapStatCards } from "./RekapStatCards";
import { FokusEvaluasiChart } from "./FokusEvaluasiChart";
import { HambatanTerbanyakCard } from "./HambatanTerbanyakCard";
import { PetaIndeksUnitKerjaTable } from "./PetaIndeksUnitKerjaTable";
import { IndividuFilterBar } from "./IndividuFilterBar";
import { HasilIndividuTable } from "./HasilIndividuTable";
import { fetchLaporanRekap } from "@/lib/api";

export const LaporanView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LaporanActiveTab>("rekap");

  // Rekap filters (sent to PostgreSQL backend)
  const [pelatihanFilter, setPelatihanFilter] = useState("Semua pelatihan");
  const [tahunFilter, setTahunFilter] = useState("Semua tahun");
  const [unitKerjaFilter, setUnitKerjaFilter] = useState("Semua unit kerja");

  // Individu tab local filters
  const [searchQuery, setSearchQuery] = useState("");
  const [individuPeriodeFilter, setIndividuPeriodeFilter] = useState("Semua periode");

  // Live DB state
  const [rekapData, setRekapData] = useState<LaporanRekapResponse | null>(null);
  const [filterOptions, setFilterOptions] = useState<RekapFilterOptions>({
    pelatihan: [],
    tahun: [],
    unitKerja: [],
    periode: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const loadRekap = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res: LaporanRekapResponse = await fetchLaporanRekap({
        pelatihan: pelatihanFilter,
        tahun: tahunFilter,
        unitKerja: unitKerjaFilter,
      });
      setRekapData(res);
      if (res?.filterOptions) {
        setFilterOptions(res.filterOptions);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data rekapitulasi laporan dari database."
      );
    } finally {
      setIsLoading(false);
    }
  }, [pelatihanFilter, tahunFilter, unitKerjaFilter]);

  useEffect(() => {
    loadRekap();
  }, [loadRekap]);

  const stats = rekapData?.stats || EMPTY_REKAP_STATS;
  const maxScale = stats.maxScale || 5;
  const fokusList = rekapData?.fokusList || [];
  const hambatanList = rekapData?.hambatanList || [];
  const unitKerjaList = rekapData?.unitKerjaList || [];
  const hasilIndividuList = rekapData?.hasilIndividuList || [];

  // Filtered individu alumni
  const filteredAlumni = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hasilIndividuList.filter((alumni) => {
      const matchesSearch =
        !q ||
        alumni.nama.toLowerCase().includes(q) ||
        alumni.nip.toLowerCase().includes(q) ||
        alumni.jabatan.toLowerCase().includes(q);

      const matchesPeriode =
        individuPeriodeFilter === "Semua periode" ||
        alumni.periode === individuPeriodeFilter;

      return matchesSearch && matchesPeriode;
    });
  }, [hasilIndividuList, searchQuery, individuPeriodeFilter]);

  const handleExportExcel = () => {
    if (!rekapData) {
      showToast("Belum ada data laporan untuk diekspor.");
      return;
    }
    const rows = [
      ["Nama Alumni", "NIP", "Jabatan", "Periode", "Penilai Selesai", "Penilai Total", "Indeks", "Kategori", "Status"],
      ...hasilIndividuList.map((a) => [
        a.nama,
        a.nip,
        a.jabatan,
        a.periode,
        String(a.penilaiSelesai),
        String(a.penilaiTotal),
        a.indeks > 0 ? a.indeks.toFixed(2) : "-",
        a.kategoriNilai,
        a.status,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-evaluasi-360.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Berkas rekapitulasi evaluasi 360 berhasil diunduh (CSV).");
  };

  const handleExportPdf = () => {
    window.print();
    showToast("Membuka dialog cetak PDF Laporan Hasil Evaluasi.");
  };

  return (
    <div className="hl-container">
      {/* Toast Notification with AnimatePresence */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            role="status"
            aria-live="polite"
            style={{
              position: "fixed",
              bottom: 24,
              right: 24,
              zIndex: 10000,
              maxWidth: 420,
              padding: "12px 18px",
              borderRadius: 12,
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: "13px",
              fontWeight: 500,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
            }}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 450, damping: 28 }}
          >
            <span style={{ flex: 1, lineHeight: 1.4 }}>{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: 4,
              }}
              aria-label="Tutup notifikasi"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <LaporanHeader
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
      />

      {/* Main Tabs + Refresh Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <LaporanTabs activeTab={activeTab} onChangeTab={setActiveTab} />
        <button
          type="button"
          className="dash-btn-outline"
          style={{ padding: "6px 12px", fontSize: "12.5px" }}
          onClick={loadRekap}
          disabled={isLoading}
        >
          <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
          <span>Segarkan Data DB</span>
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #fecaca",
            borderRadius: "14px",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            textAlign: "center",
          }}
        >
          <AlertCircle size={26} color="#dc2626" />
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0f172a" }}>
            Gagal Memuat Data Laporan dari Database
          </div>
          <div style={{ fontSize: "13px", color: "#64748b", maxWidth: "460px" }}>
            {error}
          </div>
          <button type="button" className="dash-btn-primary" onClick={loadRekap}>
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* Initial Loading State */}
      {isLoading && !rekapData && !error ? (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "64px 20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
            color: "#64748b",
            fontSize: "13.5px",
          }}
        >
          <Loader2 size={28} className="animate-spin" color="#1d4ed8" />
          <span>Memuat rekapitulasi hasil evaluasi dari database...</span>
        </div>
      ) : (
        /* Animated Tab Panels */
        <AnimatePresence mode="wait">
          {activeTab === "rekap" && (
            <motion.div
              key="tab-panel-rekap"
              style={{ display: "flex", flexDirection: "column", gap: 20 }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Filters */}
              <RekapFilterBar
                pelatihan={pelatihanFilter}
                onPelatihanChange={setPelatihanFilter}
                tahun={tahunFilter}
                onTahunChange={setTahunFilter}
                unitKerja={unitKerjaFilter}
                onUnitKerjaChange={setUnitKerjaFilter}
                pelatihanOptions={filterOptions.pelatihan}
                tahunOptions={filterOptions.tahun}
                unitKerjaOptions={filterOptions.unitKerja}
              />

              {/* 4 Stat Cards */}
              <RekapStatCards stats={stats} />

              {/* Grid: Bar Chart + Hambatan */}
              <div className="hl-chart-hambatan-grid">
                <FokusEvaluasiChart
                  items={fokusList}
                  maxScale={maxScale}
                  onDetailClick={() => setActiveTab("individu")}
                />
                <HambatanTerbanyakCard
                  items={hambatanList}
                  onManageClick={() =>
                    showToast("Kategori hambatan bersumber dari isian terbuka penilai di database.")
                  }
                />
              </div>

              {/* Heatmap Unit Kerja Table */}
              <PetaIndeksUnitKerjaTable data={unitKerjaList} maxScale={maxScale} />
            </motion.div>
          )}

          {activeTab === "individu" && (
            <motion.div
              key="tab-panel-individu"
              style={{ display: "flex", flexDirection: "column", gap: 16 }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Filter Bar */}
              <IndividuFilterBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                periodeFilter={individuPeriodeFilter}
                onPeriodeChange={setIndividuPeriodeFilter}
                periodeOptions={filterOptions.periode}
              />

              {/* Alumni Table */}
              <HasilIndividuTable alumniList={filteredAlumni} />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};
