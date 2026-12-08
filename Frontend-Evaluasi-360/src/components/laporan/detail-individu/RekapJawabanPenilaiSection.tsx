"use client";

import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  ClipboardList,
  MessageSquareText,
  Users,
  FileSpreadsheet,
} from "lucide-react";
import { RekapPenilaiJawaban, JawabanButirItem } from "./types";

interface RekapJawabanPenilaiSectionProps {
  items: RekapPenilaiJawaban[];
  alumniNama: string;
  alumniNip?: string;
  maxScale?: number;
  onExportSuccess?: (msg: string) => void;
}

const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

const KATEGORI_SHORT: Record<string, string> = {
  D: "Diri",
  A: "Atasan",
  R: "Rekan",
  B: "Bawahan",
};

const LIKERT_LABEL_5: Record<number, string> = {
  1: "Sangat Kurang",
  2: "Kurang",
  3: "Cukup",
  4: "Baik",
  5: "Sangat Baik",
};

const LIKERT_LABEL_4: Record<number, string> = {
  1: "Kurang",
  2: "Cukup",
  3: "Baik",
  4: "Sangat Baik",
};

function getSkorBadgeClass(skor: number, maxScale: number): string {
  const ratio = maxScale > 0 ? skor / maxScale : 0;
  if (ratio >= 0.8) return "dhi-skor-pill high";
  if (ratio >= 0.6) return "dhi-skor-pill good";
  if (ratio >= 0.4) return "dhi-skor-pill mid";
  return "dhi-skor-pill low";
}

function getKategoriBadgeClass(kategori: string): string {
  switch (kategori.toUpperCase()) {
    case "D":
      return "dhi-kat-badge kat-d";
    case "A":
      return "dhi-kat-badge kat-a";
    case "R":
      return "dhi-kat-badge kat-r";
    case "B":
      return "dhi-kat-badge kat-b";
    default:
      return "dhi-kat-badge";
  }
}

export const RekapJawabanPenilaiSection: React.FC<RekapJawabanPenilaiSectionProps> = ({
  items,
  alumniNama,
  alumniNip,
  maxScale = 5,
  onExportSuccess,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<string>("all");

  // Reset tab when switching alumni
  useEffect(() => {
    setActiveTab("all");
  }, [alumniNama, alumniNip]);

  const completedCount = useMemo(
    () => items.filter((p) => p.status === "Selesai").length,
    [items]
  );

  const selectedPenilai = useMemo(
    () => items.find((p) => p.penugasanId === activeTab) || null,
    [items, activeTab]
  );

  // Build consolidated matrix across all evaluators for "Semua Penilai" view
  const matrixRows = useMemo(() => {
    const map = new Map<
      string,
      {
        butirId: string;
        kode: string;
        pertanyaan: string;
        fokusTitle: string;
        scores: Record<string, { skor: number; catatan?: string }>;
      }
    >();

    for (const pen of items) {
      for (const j of pen.jawabanButir || []) {
        if (!map.has(j.butirId)) {
          map.set(j.butirId, {
            butirId: j.butirId,
            kode: j.kode,
            pertanyaan: j.pertanyaan,
            fokusTitle: j.fokusTitle,
            scores: {},
          });
        }
        map.get(j.butirId)!.scores[pen.penugasanId] = {
          skor: j.skor,
          catatan: j.catatan,
        };
      }
    }

    return Array.from(map.values());
  }, [items]);

  // Group single evaluator's answers by fokusTitle
  const groupedSingleAnswers = useMemo(() => {
    if (!selectedPenilai) return [];
    const groups = new Map<string, JawabanButirItem[]>();
    for (const j of selectedPenilai.jawabanButir || []) {
      const key = j.fokusTitle || "Fokus Evaluasi";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(j);
    }
    return Array.from(groups.entries());
  }, [selectedPenilai]);

  const getLikertLabel = (skor: number) =>
    (maxScale <= 4 ? LIKERT_LABEL_4[skor] : LIKERT_LABEL_5[skor]) || "";

  const handleExportAllAnswersCsv = () => {
    const header = [
      "Penilai",
      "NIP Penilai",
      "Kategori",
      "Status",
      "Waktu Submit",
      "Tipe",
      "Fokus",
      "Kode",
      "Pertanyaan",
      "Skor",
      "Jawaban / Catatan",
    ];
    const rows: string[][] = [header];

    for (const p of items) {
      for (const j of p.jawabanButir || []) {
        rows.push([
          p.penilaiNama,
          p.penilaiNip,
          p.kategoriLabel,
          p.status,
          p.submittedAt,
          "Skala Likert",
          j.fokusTitle,
          j.kode,
          j.pertanyaan,
          String(j.skor),
          j.catatan || "",
        ]);
      }
      for (const t of p.jawabanTerbuka || []) {
        rows.push([
          p.penilaiNama,
          p.penilaiNip,
          p.kategoriLabel,
          p.status,
          p.submittedAt,
          "Isian Terbuka",
          t.fokusTitle,
          "",
          t.pertanyaan,
          "-",
          t.jawaban,
        ]);
      }
    }

    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-semua-jawaban-${alumniNip || alumniNama}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onExportSuccess?.(`Rekap seluruh jawaban penilai untuk ${alumniNama} berhasil diunduh (CSV).`);
  };

  return (
    <section
      className="dhi-card dhi-rekap-jawaban-card"
      aria-label="Rekap semua jawaban dari semua penilai"
    >
      {/* Header */}
      <div className="dhi-rekap-header">
        <div>
          <h2 className="dhi-card-title">Rekap semua jawaban penilai</h2>
          <p className="dhi-card-subtitle">
            {completedCount} dari {items.length} penilai telah menyerahkan jawaban &bull; klik tab penilai untuk melihat detail per butir
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            className="dhi-action-btn"
            onClick={handleExportAllAnswersCsv}
          >
            <FileSpreadsheet size={14} style={{ color: "#1F6FD1" }} />
            <span>Unduh Semua Jawaban (CSV)</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="dhi-empty-box">
          Belum ada penilai yang ditugaskan untuk alumni ini di database.
        </div>
      ) : (
        <>
          {/* Evaluator Switcher Tabs */}
          <div className="dhi-penilai-tabs" role="tablist" aria-label="Pilih penilai">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "all"}
              className={`dhi-penilai-tab ${activeTab === "all" ? "active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              <Users size={13} />
              <span>Semua Penilai ({items.length})</span>
            </button>

            {items.map((p) => {
              const isDone = p.status === "Selesai";
              const shortKat = KATEGORI_SHORT[p.kategori] || p.kategori;
              return (
                <button
                  key={p.penugasanId}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === p.penugasanId}
                  className={`dhi-penilai-tab ${
                    activeTab === p.penugasanId ? "active" : ""
                  }`}
                  onClick={() => setActiveTab(p.penugasanId)}
                >
                  <span className={getKategoriBadgeClass(p.kategori)}>
                    {shortKat}
                  </span>
                  <span className="dhi-penilai-tab-name">{p.penilaiNama}</span>
                  {isDone ? (
                    <CheckCircle2 size={13} color="#10B981" />
                  ) : (
                    <Clock size={13} color="#94A3B8" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Animated Tab Content */}
          <AnimatePresence mode="wait">
            {activeTab === "all" ? (
              <motion.div
                key="tab-all"
                className="dhi-rekap-body"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
              >
                {/* Summary Strip of All Evaluators */}
                <div className="dhi-penilai-summary-grid">
                  {items.map((p) => {
                    const isDone = p.status === "Selesai";
                    return (
                      <button
                        key={p.penugasanId}
                        type="button"
                        className="dhi-penilai-mini-card"
                        onClick={() => setActiveTab(p.penugasanId)}
                      >
                        <div className="dhi-penilai-mini-top">
                          <span className={getKategoriBadgeClass(p.kategori)}>
                            {p.kategoriLabel}
                          </span>
                          <span
                            className={`dhi-mini-status ${
                              isDone ? "done" : "pending"
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <p className="dhi-penilai-mini-name">{p.penilaiNama}</p>
                        <p className="dhi-penilai-mini-meta">
                          {p.penilaiJabatan || p.penilaiNip}
                        </p>
                        <div className="dhi-penilai-mini-foot">
                          <span>
                            {p.totalJawaban} butir &bull;{" "}
                            {p.jawabanTerbuka.length} isian
                          </span>
                          <strong>
                            {p.rataRataSkor > 0
                              ? `${p.rataRataSkor.toFixed(2).replace(".", ",")} / ${maxScale}`
                              : "—"}
                          </strong>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Consolidated Matrix Table (All Evaluators Side-by-Side) */}
                {matrixRows.length === 0 ? (
                  <div className="dhi-empty-box">
                    Belum ada jawaban kuesioner yang diserahkan oleh penilai di database.
                  </div>
                ) : (
                  <div className="dhi-table-responsive">
                    <table className="dhi-table dhi-matrix-table">
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: 64 }}>Kode</th>
                          <th scope="col">Butir Pertanyaan</th>
                          {items.map((p) => (
                            <th
                              key={p.penugasanId}
                              scope="col"
                              className="dhi-col-center"
                              style={{ minWidth: 92 }}
                              title={`${p.penilaiNama} (${p.kategoriLabel})`}
                            >
                              <div>{KATEGORI_SHORT[p.kategori] || p.kategori}</div>
                              <div className="dhi-th-sub">
                                {p.penilaiNama.split(" ")[0]}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matrixRows.map((row) => (
                          <tr key={row.butirId}>
                            <td className="dhi-tabular" style={{ fontWeight: 700, color: "#0B2E59" }}>
                              {row.kode}
                            </td>
                            <td>
                              <div className="dhi-q-text">{row.pertanyaan}</div>
                              <div className="dhi-q-fokus">{row.fokusTitle}</div>
                            </td>
                            {items.map((p) => {
                              const cell = row.scores[p.penugasanId];
                              return (
                                <td key={p.penugasanId} className="dhi-col-center">
                                  {cell ? (
                                    <span
                                      className={getSkorBadgeClass(cell.skor, maxScale)}
                                      title={
                                        cell.catatan
                                          ? `${getLikertLabel(cell.skor)} — Catatan: ${cell.catatan}`
                                          : getLikertLabel(cell.skor)
                                      }
                                    >
                                      {cell.skor}
                                    </span>
                                  ) : (
                                    <span style={{ color: "#CBD5E1" }}>—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            ) : selectedPenilai ? (
              <motion.div
                key={`tab-${selectedPenilai.penugasanId}`}
                className="dhi-rekap-body"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
              >
                {/* Evaluator Profile Strip */}
                <div className="dhi-penilai-detail-banner">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className={getKategoriBadgeClass(selectedPenilai.kategori)}>
                        {selectedPenilai.kategoriLabel}
                      </span>
                      <strong style={{ fontSize: "14px", color: "#0B2E59" }}>
                        {selectedPenilai.penilaiNama}
                      </strong>
                      {selectedPenilai.penilaiNip && (
                        <span style={{ fontSize: "11.5px", color: "#64748B" }}>
                          NIP {selectedPenilai.penilaiNip}
                        </span>
                      )}
                    </div>
                    <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#64748B" }}>
                      {selectedPenilai.penilaiJabatan || "Penilai 360"} &bull; Waktu submit:{" "}
                      <strong style={{ color: "#334155" }}>{selectedPenilai.submittedAt}</strong>
                    </p>
                  </div>
                  <div className="dhi-penilai-detail-score">
                    <span style={{ fontSize: "11px", color: "#64748B", fontWeight: 600 }}>
                      Rata-rata Skor
                    </span>
                    <strong style={{ fontSize: "18px", color: "#0B2E59" }}>
                      {selectedPenilai.rataRataSkor > 0
                        ? `${selectedPenilai.rataRataSkor.toFixed(2).replace(".", ",")} / ${maxScale}`
                        : "—"}
                    </strong>
                  </div>
                </div>

                {/* Likert Answers Grouped by Fokus */}
                {groupedSingleAnswers.length === 0 ? (
                  <div className="dhi-empty-box">
                    <ClipboardList size={18} style={{ color: "#94A3B8", marginBottom: 4 }} />
                    <div>
                      Penilai ini berstatus <strong>{selectedPenilai.status}</strong> dan belum menyerahkan jawaban kuesioner.
                    </div>
                  </div>
                ) : (
                  <div className="dhi-fokus-answer-groups">
                    {groupedSingleAnswers.map(([fokusTitle, butirList]) => (
                      <div key={fokusTitle} className="dhi-fokus-answer-group">
                        <div className="dhi-fokus-group-title">{fokusTitle}</div>
                        <div className="dhi-answer-list">
                          {butirList.map((j) => (
                            <div key={j.butirId} className="dhi-answer-item">
                              <div className="dhi-answer-left">
                                <span className="dhi-answer-code">{j.kode}</span>
                                <div>
                                  <p className="dhi-answer-q">{j.pertanyaan}</p>
                                  {j.catatan && (
                                    <p className="dhi-answer-note">
                                      Catatan: &ldquo;{j.catatan}&rdquo;
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="dhi-answer-right">
                                <span className={getSkorBadgeClass(j.skor, maxScale)}>
                                  {j.skor} / {maxScale}
                                </span>
                                <span className="dhi-answer-scale-label">
                                  {getLikertLabel(j.skor)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Open-Ended Answers from this Evaluator */}
                {selectedPenilai.jawabanTerbuka.length > 0 && (
                  <div className="dhi-open-answers-block">
                    <div className="dhi-open-answers-title">
                      <MessageSquareText size={14} color="#1F6FD1" />
                      <span>Jawaban Isian Terbuka ({selectedPenilai.jawabanTerbuka.length})</span>
                    </div>
                    <div className="dhi-open-answers-list">
                      {selectedPenilai.jawabanTerbuka.map((t) => (
                        <div key={t.id} className="dhi-open-answer-item">
                          <p className="dhi-open-answer-q">{t.pertanyaan}</p>
                          <p className="dhi-open-answer-val">&ldquo;{t.jawaban}&rdquo;</p>
                          {t.kategoriHambatan && (
                            <span className="dhi-open-answer-cat">
                              Kategori: {t.kategoriHambatan}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </>
      )}
    </section>
  );
};
