"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  ClipboardList,
} from "lucide-react";
import "./detail-individu.css";
import { AlumniDetailData } from "./types";
import { DetailIndividuHeader } from "./DetailIndividuHeader";
import { RadarProfilCard } from "./RadarProfilCard";
import { StatRingkasanCards } from "./StatRingkasanCards";
import { TabelRincianFokus } from "./TabelRincianFokus";
import { HambatanKutipanSection } from "./HambatanKutipanSection";
import { RekapJawabanPenilaiSection } from "./RekapJawabanPenilaiSection";
import { fetchLaporanDetailIndividu } from "@/lib/api";

interface DetailIndividuViewProps {
  initialData?: AlumniDetailData;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const DetailIndividuView: React.FC<DetailIndividuViewProps> = ({
  initialData,
}) => {
  const searchParams = useSearchParams();
  const paramId = searchParams.get("id") || "";

  const [selectedAlumniId, setSelectedAlumniId] = useState<string>(paramId);
  const [data, setData] = useState<AlumniDetailData | null>(initialData || null);
  const [isLoading, setIsLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showRekapJawaban, setShowRekapJawaban] = useState(false);
  const rekapSectionRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const handleToggleRekapJawaban = () => {
    setShowRekapJawaban((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          rekapSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 120);
      }
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  useEffect(() => {
    if (paramId && paramId !== selectedAlumniId) {
      setSelectedAlumniId(paramId);
    }
  }, [paramId, selectedAlumniId]);

  const loadDetail = useCallback(async (targetId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const detail: AlumniDetailData = await fetchLaporanDetailIndividu(
        targetId || "default"
      );
      setData(detail);
      if (detail?.id && !targetId) {
        setSelectedAlumniId(detail.id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data hasil individu dari database."
      );
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDetail(selectedAlumniId);
  }, [selectedAlumniId, loadDetail]);

  const handleExportPdf = () => {
    if (!data) return;
    window.print();
    showToast(`Membuka dialog cetak PDF Laporan ${data.nama}.`);
  };

  const handleExportCsv = () => {
    if (!data) return;
    const fmt = (v: number | null | undefined) =>
      v !== null && v !== undefined && v > 0 ? v.toFixed(2) : "-";
    const rows = [
      ["Fokus", "Diri", "Atasan", "Rekan", "Bawahan", "Pihak Lain", "Selisih"],
      ...data.rincianFokus.map((r) => [
        r.fokus,
        fmt(r.diri),
        fmt(r.atasan),
        fmt(r.rekan),
        fmt(r.bawahan),
        fmt(r.pihakLain),
        r.diri > 0 && r.pihakLain > 0 ? r.selisih.toFixed(2) : "-",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hasil-360-${data.nip || data.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Data evaluasi 360 ${data.nama} berhasil diunduh (CSV).`);
  };

  const maxScale = data?.maxScale || 5;
  const isInitialLoading = isLoading && !data;
  const isSwitching = isLoading && !!data;

  return (
    <div className="dhi-container">
      {/* Toast Notification */}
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
              boxShadow:
                "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: "13px",
              fontWeight: 500,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
            }}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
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

      {/* Unified Compact Top Toolbar */}
      <div className="dhi-toolbar">
        {/* Subtle animated loading bar when switching alumni */}
        <AnimatePresence>
          {isSwitching && (
            <motion.div
              className="dhi-toolbar-progress"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            />
          )}
        </AnimatePresence>

        <div className="dhi-toolbar-left">
          <Link
            href="/laporan"
            className="dhi-back-btn"
            title="Kembali ke daftar alumni"
          >
            <ArrowLeft size={14} />
            <span>Kembali</span>
          </Link>
        </div>

        <div className="dhi-actions-group">
          <button
            type="button"
            className={`dhi-action-btn ${
              showRekapJawaban ? "dhi-action-btn-active" : "dhi-action-btn-primary"
            }`}
            onClick={handleToggleRekapJawaban}
            disabled={!data}
            aria-expanded={showRekapJawaban}
            aria-controls="rekap-penilaian-alumni"
          >
            <ClipboardList size={14} />
            <span>
              {showRekapJawaban ? "Sembunyikan Rekap" : "Lihat Rekap Penilaian"}
            </span>
            {data && (
              <span className="dhi-btn-count-pill">
                {data.penilaiSelesai}/{data.penilaiTotal}
              </span>
            )}
          </button>
          <button
            type="button"
            className="dhi-action-btn"
            onClick={() => loadDetail(selectedAlumniId || "default")}
            disabled={isLoading}
          >
            <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            className="dhi-action-btn"
            onClick={handleExportPdf}
            disabled={!data}
          >
            <Download size={14} style={{ color: "#475569" }} />
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            className="dhi-action-btn"
            onClick={handleExportCsv}
            disabled={!data}
          >
            <FileSpreadsheet size={14} style={{ color: "#1F6FD1" }} />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {isInitialLoading ? (
        <div
          className="dhi-card"
          style={{
            padding: "48px 20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            color: "#64748b",
            fontSize: "13px",
          }}
        >
          <Loader2 size={26} className="animate-spin" color="#1d4ed8" />
          <span>Memuat hasil evaluasi individu dari database...</span>
        </div>
      ) : error || !data ? (
        <div
          className="dhi-card"
          style={{
            borderColor: "#fecaca",
            padding: "32px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            textAlign: "center",
          }}
        >
          <AlertCircle size={26} color="#dc2626" />
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0f172a" }}>
            Data Hasil Individu Tidak Tersedia
          </div>
          <div style={{ fontSize: "13px", color: "#64748b", maxWidth: "460px" }}>
            {error || "Belum ada data alumni evaluasi di database."}
          </div>
          <button
            type="button"
            className="dash-btn-primary"
            style={{ marginTop: "4px" }}
            onClick={() => loadDetail(selectedAlumniId || "default")}
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={data.id}
            className={`dhi-content-stack ${isSwitching ? "is-switching" : ""}`}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: isSwitching ? 0.6 : 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          >
            {/* 1. Hero Identity Card */}
            <DetailIndividuHeader data={data} />

            {/* 2. Main 2-Column Grid */}
            <div className="dhi-main-grid">
              <RadarProfilCard scores={data.radarScores} maxScale={maxScale} />

              <div className="dhi-right-column">
                <StatRingkasanCards data={data} />
                <TabelRincianFokus items={data.rincianFokus} maxScale={maxScale} />
              </div>
            </div>

            {/* 3. Section Rekap Semua Jawaban dari Semua Penilai (Toggleable) */}
            <AnimatePresence initial={false}>
              {showRekapJawaban && (
                <motion.div
                  id="rekap-penilaian-alumni"
                  ref={rekapSectionRef}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                >
                  <RekapJawabanPenilaiSection
                    items={data.rekapJawabanPenilai || []}
                    alumniNama={data.nama}
                    alumniNip={data.nip}
                    maxScale={maxScale}
                    onExportSuccess={showToast}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* 4. Section Hambatan Penerapan */}
            <HambatanKutipanSection items={data.kutipanHambatan} />

            {/* Footer Notice */}
            <p className="dhi-footer-notice">
              Data langsung dari database PostgreSQL · Terakhir diperbarui: {data.terakhirDiperbarui}.
            </p>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};
