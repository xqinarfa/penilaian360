"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Cloud,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Settings2,
  Zap,
  Database,
  Mail,
  MessageSquare,
  GraduationCap,
  BookOpen,
  Building2,
  Users,
  X,
  Save,
  Loader2,
  Clock,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import type { SIKSyncHistoryItem } from "@/types";
import {
  fetchIntegrations,
  updateIntegrationConfig,
  testIntegrationConnection,
  fetchSyncHistory,
  syncSIKInstansi,
  syncSIKPegawai,
  type IntegrationConfigItem,
} from "@/lib/api";
import "../sistem.css";

function getCategoryIcon(key: string) {
  switch (key) {
    case "sik":
      return Database;
    case "eduhub_sso":
      return GraduationCap;
    case "kms":
      return BookOpen;
    case "smtp":
      return Mail;
    case "whatsapp":
      return MessageSquare;
    default:
      return Cloud;
  }
}

function getCategoryLabel(cat: string) {
  switch (cat) {
    case "kepegawaian":
      return "Kepegawaian & Organisasi";
    case "pembelajaran":
      return "Pembelajaran & SSO";
    case "notifikasi":
      return "Kanal Notifikasi";
    default:
      return "Sistem Eksternal";
  }
}

export default function IntegrasiPage() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationConfigItem[]>([]);
  const [syncHistory, setSyncHistory] = useState<SIKSyncHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [isSyncingInstansi, setIsSyncingInstansi] = useState(false);
  const [isSyncingPegawai, setIsSyncingPegawai] = useState(false);

  const [editingItem, setEditingItem] = useState<IntegrationConfigItem | null>(null);
  const [editEndpoint, setEditEndpoint] = useState("");
  const [editApiKey, setEditApiKey] = useState("");
  const [editCron, setEditCron] = useState("");
  const [editEnabled, setEditEnabled] = useState(true);
  const [isSavingModal, setIsSavingModal] = useState(false);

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

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [intData, histData] = await Promise.all([
        fetchIntegrations(),
        fetchSyncHistory().catch(() => []),
      ]);
      setIntegrations(intData);
      setSyncHistory(histData);
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memuat data integrasi.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openConfigModal = (item: IntegrationConfigItem) => {
    setEditingItem(item);
    setEditEndpoint(item.endpointUrl);
    setEditApiKey(item.apiKeyMasked);
    setEditCron(item.autoSyncCron);
    setEditEnabled(item.enabled);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setIsSavingModal(true);
    try {
      const updated = await updateIntegrationConfig(editingItem.key, {
        endpointUrl: editEndpoint,
        apiKeyMasked: editApiKey,
        autoSyncCron: editCron,
        enabled: editEnabled,
      });
      setIntegrations((prev) =>
        prev.map((x) => (x.key === updated.key ? updated : x))
      );
      setEditingItem(null);
      setNotification({
        type: "success",
        message: `Konfigurasi ${updated.name} berhasil disimpan ke database.`,
      });
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan konfigurasi.",
      });
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleTestConnection = async (item: IntegrationConfigItem) => {
    setTestingKey(item.key);
    try {
      const updated = await testIntegrationConnection(item.key);
      setIntegrations((prev) =>
        prev.map((x) => (x.key === updated.key ? updated : x))
      );
      setNotification({
        type: "success",
        message: `${updated.name}: ${updated.lastSyncSummary}`,
      });
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menguji koneksi.",
      });
    } finally {
      setTestingKey(null);
    }
  };

  const handleSyncInstansi = async () => {
    setIsSyncingInstansi(true);
    try {
      const res = await syncSIKInstansi("Administrator (Halaman Integrasi)");
      setNotification({
        type: "success",
        message: `Sinkronisasi Instansi SIK selesai: ${res.total_satuan_kerja} Satker & ${res.total_unit_kerja} Unit Kerja tersinkron.`,
      });
      await loadAll();
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal sinkronisasi instansi SIK.",
      });
    } finally {
      setIsSyncingInstansi(false);
    }
  };

  const handleSyncPegawai = async () => {
    setIsSyncingPegawai(true);
    try {
      const res = await syncSIKPegawai({
        triggered_by: "Administrator (Halaman Integrasi)",
      });
      setNotification({
        type: "success",
        message: `Sinkronisasi Pegawai & Atasan SIK selesai: ${res.total_pegawai} pegawai diproses (${res.total_inserted} baru, ${res.total_updated} diperbarui).`,
      });
      await loadAll();
    } catch (err) {
      setNotification({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal sinkronisasi pegawai SIK.",
      });
    } finally {
      setIsSyncingPegawai(false);
    }
  };

  const connectedCount = integrations.filter((i) => i.enabled && i.status === "Terhubung").length;
  const warningCount = integrations.filter((i) => i.enabled && i.status !== "Terhubung").length;
  const activeCount = integrations.filter((i) => i.enabled).length;

  return (
    <div className="dash-layout">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dash-main-column">
        <Topbar
          breadcrumbMain="SISTEM"
          breadcrumbSub="INTEGRASI"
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
              <h1 className="dash-page-title">Integrasi Sistem</h1>
              <p className="dash-page-subtitle">
                Kelola koneksi ke SIK Kemenhub, Eduhub SSO/LMS, KMS, serta gateway notifikasi Email &amp; WhatsApp.
              </p>
            </div>
            <div className="dash-pegawai-actions">
              <button
                type="button"
                className="dash-btn-action-outline"
                onClick={loadAll}
                disabled={isLoading}
              >
                <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                <span>Segarkan</span>
              </button>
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
                <span>{isSyncingInstansi ? "Menyinkronkan..." : "Sync Instansi SIK"}</span>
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
                  <Users size={14} />
                )}
                <span>{isSyncingPegawai ? "Menyinkronkan..." : "Sync Pegawai SIK"}</span>
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="sys-kpi-grid">
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon blue">
                <Cloud size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{integrations.length}</div>
                <div className="sys-kpi-label">Total Konektor Sistem</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon emerald">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{connectedCount}</div>
                <div className="sys-kpi-label">Status Terhubung</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon amber">
                <AlertCircle size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{warningCount}</div>
                <div className="sys-kpi-label">Perlu Konfigurasi ({activeCount} Aktif)</div>
              </div>
            </div>
            <div className="sys-kpi-card">
              <div className="sys-kpi-icon navy">
                <Clock size={20} />
              </div>
              <div>
                <div className="sys-kpi-val">{syncHistory.length}</div>
                <div className="sys-kpi-label">Log Sinkronisasi SIK</div>
              </div>
            </div>
          </div>

          {/* Integration Cards */}
          <div className="sys-int-grid">
            {integrations.map((item) => {
              const Icon = getCategoryIcon(item.key);
              const badgeClass = !item.enabled
                ? "inactive"
                : item.status === "Terhubung"
                ? "connected"
                : "warning";

              return (
                <motion.div
                  key={item.key}
                  className="sys-int-card"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="sys-int-card-head">
                    <div className="sys-int-title-wrap">
                      <div className={`sys-int-icon-box ${item.category}`}>
                        <Icon size={20} />
                      </div>
                      <div>
                        <span className="sys-int-cat">{getCategoryLabel(item.category)}</span>
                        <h3 className="sys-int-name">{item.name}</h3>
                      </div>
                    </div>
                    <span className={`sys-status-badge ${badgeClass}`}>
                      {item.status}
                    </span>
                  </div>

                  <p className="sys-int-desc">{item.description}</p>

                  <div className="sys-int-meta">
                    <div className="sys-int-meta-row">
                      <span className="sys-int-meta-label">Endpoint</span>
                      <span className="sys-int-meta-val">{item.endpointUrl}</span>
                    </div>
                    <div className="sys-int-meta-row">
                      <span className="sys-int-meta-label">Autentikasi</span>
                      <span className="sys-int-meta-val">
                        {item.authMode} ({item.apiKeyMasked || "-"})
                      </span>
                    </div>
                    <div className="sys-int-meta-row">
                      <span className="sys-int-meta-label">Jadwal</span>
                      <span className="sys-int-meta-val">{item.autoSyncCron || "-"}</span>
                    </div>
                    <div className="sys-int-meta-row">
                      <span className="sys-int-meta-label">Catatan Terakhir</span>
                      <span className="sys-int-meta-val">{item.lastSyncSummary || "-"}</span>
                    </div>
                  </div>

                  <div className="sys-int-actions">
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      {item.lastSyncAt
                        ? `Dicek: ${new Date(item.lastSyncAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : "Belum diuji"}
                    </span>
                    <div className="sys-int-btn-group">
                      <button
                        type="button"
                        className="sys-btn-sm"
                        disabled={testingKey === item.key}
                        onClick={() => handleTestConnection(item)}
                      >
                        {testingKey === item.key ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Zap size={13} />
                        )}
                        <span>Uji Koneksi</span>
                      </button>
                      <button
                        type="button"
                        className="sys-btn-sm primary"
                        onClick={() => openConfigModal(item)}
                      >
                        <Settings2 size={13} />
                        <span>Konfigurasi</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Audit Log Sinkronisasi SIK */}
          <div className="sys-panel">
            <div className="sys-panel-head">
              <div>
                <h2 className="sys-panel-title">Riwayat Sinkronisasi SIK Kemenhub</h2>
                <p className="sys-panel-sub">
                  Catatan sinkronisasi data pegawai, jabatan, relasi atasan, dan struktur instansi dari server SIK.
                </p>
              </div>
              <span className="sys-status-badge connected">
                {syncHistory.length} Catatan
              </span>
            </div>

            <div className="sys-table-wrap">
              <table className="sys-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Pemicu</th>
                    <th>Status</th>
                    <th>Total Diproses</th>
                    <th>Ringkasan</th>
                  </tr>
                </thead>
                <tbody>
                  {syncHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", padding: "28px", color: "#64748b" }}>
                        Belum ada riwayat sinkronisasi SIK tercatat.
                      </td>
                    </tr>
                  ) : (
                    syncHistory.slice(0, 10).map((log) => (
                      <tr key={log.id}>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {log.createdAt
                            ? new Date(log.createdAt).toLocaleString("id-ID", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "-"}
                        </td>
                        <td>{log.triggeredByName || "Sistem"}</td>
                        <td>
                          <span
                            className={`sys-status-badge ${
                              log.status === "SUCCESS" || log.status === "Berhasil"
                                ? "connected"
                                : "warning"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td>
                          <strong>{log.totalFetched ?? 0}</strong> data
                          {typeof log.totalUpdated === "number" && (
                            <span style={{ color: "#64748b", fontSize: "11.5px" }}>
                              {" "}({log.totalInserted ?? 0} baru, {log.totalUpdated} ubah)
                            </span>
                          )}
                        </td>
                        <td style={{ color: "#475569" }}>{log.message || "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Edit Konfigurasi Integrasi */}
      <AnimatePresence>
        {editingItem && (
          <motion.div
            className="dash-modal-backdrop"
            onClick={() => !isSavingModal && setEditingItem(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="dash-modal-container"
              style={{ maxWidth: "540px", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
            >
              <div className="dash-modal-header">
                <div>
                  <span className="dash-modal-pill">Konfigurasi Konektor</span>
                  <h3 className="dash-modal-title">{editingItem.name}</h3>
                  <p className="dash-modal-subtitle">
                    Perubahan disimpan permanen ke tabel <code>integration_configs</code> di PostgreSQL.
                  </p>
                </div>
                <button
                  type="button"
                  className="dash-modal-close-btn"
                  onClick={() => setEditingItem(null)}
                  disabled={isSavingModal}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveConfig}>
                <div className="pm-form">
                  <div className="pm-toggle-row">
                    <div>
                      <div className="pm-toggle-title">Aktifkan Integrasi</div>
                      <div className="pm-toggle-desc">
                        Nonaktifkan jika layanan eksternal sedang dalam pemeliharaan.
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editEnabled}
                      className={`pm-switch ${editEnabled ? "on" : ""}`}
                      onClick={() => setEditEnabled((v) => !v)}
                    >
                      <span className="pm-switch-thumb" />
                    </button>
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="int-endpoint">
                      Endpoint URL / Host
                    </label>
                    <input
                      id="int-endpoint"
                      type="text"
                      required
                      className="pm-input"
                      value={editEndpoint}
                      onChange={(e) => setEditEndpoint(e.target.value)}
                    />
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="int-apikey">
                      Kredensial / Token ({editingItem.authMode})
                    </label>
                    <input
                      id="int-apikey"
                      type="text"
                      className="pm-input"
                      value={editApiKey}
                      onChange={(e) => setEditApiKey(e.target.value)}
                    />
                  </div>

                  <div className="pm-field">
                    <label className="pm-label" htmlFor="int-cron">
                      Jadwal Sinkronisasi Otomatis
                    </label>
                    <input
                      id="int-cron"
                      type="text"
                      className="pm-input"
                      value={editCron}
                      onChange={(e) => setEditCron(e.target.value)}
                    />
                  </div>
                </div>

                <div className="dash-modal-footer">
                  <button
                    type="button"
                    className="dash-btn-outline"
                    onClick={() => setEditingItem(null)}
                    disabled={isSavingModal}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="dash-btn-primary"
                    disabled={isSavingModal}
                  >
                    {isSavingModal ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{isSavingModal ? "Menyimpan..." : "Simpan Konfigurasi"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
