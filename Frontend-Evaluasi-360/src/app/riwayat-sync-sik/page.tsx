"use client";

import { useState, useEffect, useCallback, useMemo, Fragment } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Database,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  Clock,
  Users,
  Building2,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  X,
  Loader2,
  UserPlus,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import type { SIKSyncHistoryItem } from "@/types";
import {
  fetchSyncHistory,
  syncSIKInstansi,
  syncSIKPegawai,
} from "@/lib/api";
import "../sistem.css";

export default function RiwayatSyncSIKPage() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [historyList, setHistoryList] = useState<SIKSyncHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSyncingInstansi, setIsSyncingInstansi] = useState(false);
  const [isSyncingPegawai, setIsSyncingPegawai] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(t);
    }
  }, [notification]);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchSyncHistory();
      setHistoryList(data);
      if (data.length > 0 && !expandedId) {
        setExpandedId(data[0].id);
      }
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memuat riwayat sinkronisasi SI-K.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [expandedId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSyncInstansi = async () => {
    setIsSyncingInstansi(true);
    try {
      const res = await syncSIKInstansi("Administrator (Riwayat Sync SI-K)");
      setNotification({
        type: "success",
        message: `Sync Instansi selesai: ${res.total_satuan_kerja} Satuan Kerja & ${res.total_unit_kerja} Unit Kerja tersinkron.`,
      });
      await loadHistory();
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal sinkronisasi instansi SI-K.",
      });
    } finally {
      setIsSyncingInstansi(false);
    }
  };

  const handleSyncPegawai = async () => {
    setIsSyncingPegawai(true);
    try {
      const res = await syncSIKPegawai({
        triggered_by: "Administrator (Riwayat Sync SI-K)",
      });
      setNotification({
        type: "success",
        message: `Sync Pegawai selesai: ${res.total_pegawai} pegawai diproses (${res.total_inserted} baru, ${res.total_updated} diperbarui).`,
      });
      await loadHistory();
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal sinkronisasi pegawai SI-K.",
      });
    } finally {
      setIsSyncingPegawai(false);
    }
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return historyList.filter((item) => {
      if (statusFilter !== "ALL") {
        const normalized = (item.status || "").toUpperCase();
        if (statusFilter === "SUCCESS" && normalized !== "SUCCESS" && normalized !== "BERHASIL") {
          return false;
        }
        if (statusFilter === "FAILED" && normalized !== "FAILED" && normalized !== "GAGAL") {
          return false;
        }
        if (statusFilter === "PARTIAL" && normalized !== "PARTIAL") {
          return false;
        }
      }
      if (!q) return true;
      const inSummary =
        (item.triggeredByName || "").toLowerCase().includes(q) ||
        (item.message || "").toLowerCase().includes(q) ||
        (item.syncType || "").toLowerCase().includes(q) ||
        (item.source || "").toLowerCase().includes(q);
      const inChanges = (item.changesLog || []).some(
        (c) =>
          (c.nip || "").toLowerCase().includes(q) ||
          (c.nama || "").toLowerCase().includes(q) ||
          (c.field || "").toLowerCase().includes(q)
      );
      return inSummary || inChanges;
    });
  }, [historyList, searchQuery, statusFilter]);

  const totalSuccess = historyList.filter((h) => {
    const s = (h.status || "").toUpperCase();
    return s === "SUCCESS" || s === "BERHASIL";
  }).length;
  const totalInserted = historyList.reduce((acc, h) => acc + (h.totalInserted || 0), 0);
  const totalUpdated = historyList.reduce((acc, h) => acc + (h.totalUpdated || 0), 0);

  return (
    <div className="dash-layout">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dash-main-column">
        <Topbar
          breadcrumbMain="SISTEM"
          breadcrumbSub="RIWAYAT SYNC SI-K"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="dash-content-body">
          <AnimatePresence>
            {notification && (
              <motion.div
                className={`pgw-toast ${
                  notification.type === "success"
                    ? "pgw-toast--success"
                    : "pgw-toast--error"
                }`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <div className="pgw-toast-left">
                  {notification.type === "success" ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  <span>{notification.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotification(null)}
                  className="pgw-toast-close"
                >
                  <X size={14} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Header */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Riwayat Sync SI-K</h1>
              <p className="dash-page-subtitle">
                Audit trail lengkap sinkronisasi data pegawai, atasan, dan struktur instansi dari SIK Kemenhub.
              </p>
            </div>
            <div className="dash-pegawai-actions">
              <Link href="/data-pegawai" className="dash-btn-action-outline">
                <Users size={14} />
                <span>Data Pegawai</span>
              </Link>
              <button
                type="button"
                className="dash-btn-action-outline"
                onClick={handleSyncInstansi}
                disabled={isSyncingInstansi}
              >
                {isSyncingInstansi ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Building2 size={14} />
                )}
                <span>{isSyncingInstansi ? "Menyinkronkan..." : "Sync Instansi"}</span>
              </button>
              <button
                type="button"
                className="dash-btn-action-primary"
                onClick={handleSyncPegawai}
                disabled={isSyncingPegawai}
              >
                {isSyncingPegawai ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                <span>{isSyncingPegawai ? "Menyinkronkan..." : "Sync Pegawai SI-K"}</span>
              </button>
            </div>
          </div>

          {/* KPI Summary */}
          <div className="sys-kpi-grid">
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon blue">
                <Database size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{historyList.length}</div>
                <div className="sys-kpi-label">Total Sesi Sinkronisasi</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon emerald">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{totalSuccess}</div>
                <div className="sys-kpi-label">Sinkronisasi Berhasil</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon navy">
                <UserPlus size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{totalInserted}</div>
                <div className="sys-kpi-label">Total Data Baru Masuk</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon amber">
                <Clock size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{totalUpdated}</div>
                <div className="sys-kpi-label">Total Data Diperbarui</div>
              </div>
            </div>
          </div>

          {/* Filter & History Panel */}
          <div className="sys-panel">
            <div className="sys-panel-head">
              <div>
                <h2 className="sys-panel-title">Log Eksekusi Sinkronisasi</h2>
                <p className="sys-panel-sub">
                  Klik baris untuk melihat detail perubahan atribut pegawai (NIP, nama, unit kerja, jabatan).
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <div style={{ position: "relative" }}>
                  <Search
                    size={14}
                    style={{
                      position: "absolute",
                      left: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "#64748b",
                    }}
                  />
                  <input
                    type="text"
                    className="pm-input"
                    style={{ paddingLeft: "32px", width: "240px", height: "36px" }}
                    placeholder="Cari NIP, nama, pemicu..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select
                  className="pm-select"
                  style={{ width: "160px", height: "36px" }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">Semua Status</option>
                  <option value="SUCCESS">Berhasil</option>
                  <option value="PARTIAL">Parsial</option>
                  <option value="FAILED">Gagal</option>
                </select>
                <button
                  type="button"
                  className="sys-btn-sm"
                  onClick={loadHistory}
                  disabled={isLoading}
                >
                  <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>

            <div className="sys-table-wrap">
              <table className="sys-table">
                <thead>
                  <tr>
                    <th style={{ width: "36px" }} />
                    <th>Waktu</th>
                    <th>Jenis &amp; Sumber</th>
                    <th>Pemicu</th>
                    <th>Status</th>
                    <th>Ringkasan Data</th>
                    <th>Durasi</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                        Memuat riwayat sinkronisasi SI-K...
                      </td>
                    </tr>
                  ) : filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                        Tidak ada riwayat sinkronisasi yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredList.map((item) => {
                      const isExpanded = expandedId === item.id;
                      const isSuccess =
                        (item.status || "").toUpperCase() === "SUCCESS" ||
                        (item.status || "").toUpperCase() === "BERHASIL";
                      const changes = item.changesLog || [];

                      return (
                        <Fragment key={item.id}>
                          <tr
                            onClick={() => setExpandedId(isExpanded ? null : item.id)}
                            style={{ cursor: "pointer", background: isExpanded ? "#f8fafc" : undefined }}
                          >
                            <td>
                              {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </td>
                            <td style={{ whiteSpace: "nowrap" }}>
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleString("id-ID", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "-"}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600, color: "#0f172a" }}>
                                {item.syncType || "SIK_SYNC"}
                              </div>
                              <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                                {item.source || "SIK Kemenhub SOAP"}
                              </div>
                            </td>
                            <td>{item.triggeredByName || "Sistem"}</td>
                            <td>
                              <span
                                className={`sys-status-badge ${
                                  isSuccess ? "connected" : "warning"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td>
                              <div>
                                <strong>{item.totalFetched ?? 0}</strong> ditarik ·{" "}
                                <span style={{ color: "#059669", fontWeight: 600 }}>
                                  +{item.totalInserted ?? 0} baru
                                </span>{" "}
                                ·{" "}
                                <span style={{ color: "#2563eb", fontWeight: 600 }}>
                                  {item.totalUpdated ?? 0} ubah
                                </span>
                                {(item.totalFailed ?? 0) > 0 && (
                                  <>
                                    {" "}·{" "}
                                    <span style={{ color: "#dc2626", fontWeight: 600 }}>
                                      {item.totalFailed} gagal
                                    </span>
                                  </>
                                )}
                              </div>
                              {item.message && (
                                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                  {item.message}
                                </div>
                              )}
                            </td>
                            <td style={{ whiteSpace: "nowrap", color: "#475569" }}>
                              {item.durationMs
                                ? item.durationMs >= 1000
                                  ? `${(item.durationMs / 1000).toFixed(1)} dtk`
                                  : `${item.durationMs} ms`
                                : "-"}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr key={`${item.id}-detail`}>
                              <td colSpan={7} style={{ background: "#f8fafc", padding: "14px 20px" }}>
                                <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "8px" }}>
                                  Detail Perubahan Data ({changes.length} catatan)
                                </div>
                                {changes.length === 0 ? (
                                  <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                                    Tidak ada perubahan field individual yang dicatat pada sesi ini (data sudah mutakhir atau sinkronisasi referensi instansi).
                                  </div>
                                ) : (
                                  <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "10px", background: "#ffffff" }}>
                                    <table className="sys-table" style={{ fontSize: "12px" }}>
                                      <thead>
                                        <tr>
                                          <th>NIP</th>
                                          <th>Nama Pegawai</th>
                                          <th>Tipe</th>
                                          <th>Field</th>
                                          <th>Perubahan</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {changes.slice(0, 100).map((chg, idx) => (
                                          <tr key={`${item.id}-chg-${idx}`}>
                                            <td style={{ fontFamily: "monospace" }}>{chg.nip}</td>
                                            <td style={{ fontWeight: 600 }}>{chg.nama}</td>
                                            <td>
                                              <span
                                                className={`sys-status-badge ${
                                                  chg.changeType === "INSERT" ? "connected" : "warning"
                                                }`}
                                              >
                                                {chg.changeType}
                                              </span>
                                            </td>
                                            <td>{chg.field}</td>
                                            <td>
                                              <span style={{ color: "#64748b" }}>{chg.oldValue || "-"}</span>
                                              <ArrowRight
                                                size={12}
                                                style={{ display: "inline", margin: "0 6px", color: "#94a3b8" }}
                                              />
                                              <span style={{ color: "#0f172a", fontWeight: 600 }}>
                                                {chg.newValue || "-"}
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
