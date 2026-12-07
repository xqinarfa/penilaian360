"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  Landmark,
  Layers,
  GitBranch,
  RefreshCw,
  Search,
  Users,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Loader2,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react";
import { Sidebar, Topbar } from "@/components/dashboard";
import {
  fetchSIKSatuanKerja,
  fetchSIKUnitKerja,
  fetchSIKSubUnitKerja,
  syncSIKInstansi,
  syncSIKPegawai,
  type RefSatuanKerjaItem,
  type RefUnitKerjaItem,
  type RefSubUnitKerjaItem,
} from "@/lib/api";
import "./data-instansi.css";

type ActiveTab = "tree" | "satker" | "unit" | "subunit";

export default function DataInstansiPage() {
  const [satkerList, setSatkerList] = useState<RefSatuanKerjaItem[]>([]);
  const [unitList, setUnitList] = useState<RefUnitKerjaItem[]>([]);
  const [subUnitList, setSubUnitList] = useState<RefSubUnitKerjaItem[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>("tree");
  const [selectedSatker, setSelectedSatker] = useState<string>("all");
  const [selectedUnit, setSelectedUnit] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [expandedSatkers, setExpandedSatkers] = useState<Record<string, boolean>>({});
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingInstansi, setIsSyncingInstansi] = useState(false);
  const [syncingUnitKode, setSyncingUnitKode] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setIsLoading(true);
      const [satkers, units, subUnits] = await Promise.all([
        fetchSIKSatuanKerja().catch(() => []),
        fetchSIKUnitKerja().catch(() => []),
        fetchSIKSubUnitKerja().catch(() => []),
      ]);
      setSatkerList(satkers);
      setUnitList(units);
      setSubUnitList(subUnits);

      if (!isRefresh) {
        const exp: Record<string, boolean> = {};
        satkers.forEach((s) => {
          exp[s.id] = s.id === "bpsdm";
        });
        setExpandedSatkers(exp);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memuat struktur instansi dari backend.";
      setNotification({ type: "error", message: msg });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const handleSyncInstansi = async () => {
    setIsSyncingInstansi(true);
    setNotification(null);
    try {
      const res = await syncSIKInstansi("Administrator PPSDMAP");
      setNotification({ type: "success", message: res.message });
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyinkronkan daftar instansi dari SI-K.";
      setNotification({ type: "error", message: msg });
    } finally {
      setIsSyncingInstansi(false);
    }
  };

  const handleSyncUnitPegawai = async (unit: RefUnitKerjaItem) => {
    setSyncingUnitKode(unit.kode);
    setNotification(null);
    try {
      const res = await syncSIKPegawai({
        unit_kerja_ids: [unit.kode],
        triggered_by: "Administrator PPSDMAP",
      });
      setNotification({
        type: "success",
        message: `${unit.nama}: ${res.message}`,
      });
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : `Gagal menyinkronkan pegawai untuk ${unit.nama}.`;
      setNotification({ type: "error", message: msg });
    } finally {
      setSyncingUnitKode(null);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredSatkers = useMemo(() => {
    if (!q) return satkerList;
    return satkerList.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.kode.toLowerCase().includes(q) ||
        (s.singkatan || "").toLowerCase().includes(q)
    );
  }, [satkerList, q]);

  const filteredUnits = useMemo(() => {
    return unitList.filter((u) => {
      if (selectedSatker !== "all" && u.satuan_kerja_id !== selectedSatker) {
        return false;
      }
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.kode.toLowerCase().includes(q) ||
        u.satuan_kerja_nama.toLowerCase().includes(q) ||
        (u.lokasi || "").toLowerCase().includes(q)
      );
    });
  }, [unitList, selectedSatker, q]);

  const filteredSubUnits = useMemo(() => {
    return subUnitList.filter((su) => {
      if (selectedSatker !== "all" && su.satuan_kerja_id !== selectedSatker) {
        return false;
      }
      if (selectedUnit !== "all" && su.unit_kerja_id !== selectedUnit) {
        return false;
      }
      if (!q) return true;
      return (
        su.nama.toLowerCase().includes(q) ||
        su.kode.toLowerCase().includes(q) ||
        su.unit_kerja_nama.toLowerCase().includes(q)
      );
    });
  }, [subUnitList, selectedSatker, selectedUnit, q]);

  const totalPegawaiTersinkron = useMemo(
    () => unitList.reduce((acc, u) => acc + (u.total_pegawai || 0), 0),
    [unitList]
  );

  const toggleSatker = (id: string) =>
    setExpandedSatkers((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleUnit = (id: string) =>
    setExpandedUnits((prev) => ({ ...prev, [id]: !prev[id] }));

  const expandAll = () => {
    const sMap: Record<string, boolean> = {};
    satkerList.forEach((s) => (sMap[s.id] = true));
    setExpandedSatkers(sMap);
  };

  const collapseAll = () => {
    setExpandedSatkers({});
    setExpandedUnits({});
  };

  return (
    <div className="dash-layout">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dash-main-column">
        <Topbar
          breadcrumbMain="DATA"
          breadcrumbSub="DATA INSTANSI"
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="dash-content-body">
          {/* Toast Notification */}
          <AnimatePresence>
            {notification && (
              <motion.div
                className={`inst-toast ${
                  notification.type === "success"
                    ? "inst-toast--success"
                    : "inst-toast--error"
                }`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <div className="inst-toast-content">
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
                  className="inst-toast-close"
                  aria-label="Tutup notifikasi"
                >
                  <X size={15} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Header Bar */}
          <div className="dash-page-header">
            <div>
              <h1 className="dash-page-title">Master Instansi &amp; Struktur Organisasi</h1>
              <div className="dash-pegawai-header-meta">
                <span>Hierarki 3 tingkat Kementerian Perhubungan</span>
                <span className="dash-meta-dot">·</span>
                <strong>{satkerList.length} Satuan Kerja</strong>
                <span className="dash-meta-dot">·</span>
                <strong>{unitList.length} Unit Kerja</strong>
              </div>
            </div>

            <div className="dash-header-action-btns">
              <motion.button
                type="button"
                className="dash-btn-outline"
                onClick={() => loadData(true)}
                disabled={isLoading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <RefreshCw size={14} className={isLoading ? "inst-spin" : ""} />
                <span>Segarkan</span>
              </motion.button>
              <motion.button
                type="button"
                className="dash-btn-primary"
                onClick={handleSyncInstansi}
                disabled={isSyncingInstansi}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {isSyncingInstansi ? (
                  <Loader2 size={14} className="inst-spin" />
                ) : (
                  <Building2 size={14} />
                )}
                <span>
                  {isSyncingInstansi ? "Menyinkronkan..." : "Sync Instansi SI-K"}
                </span>
              </motion.button>
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="inst-kpi-grid">
            <div className="inst-kpi-card">
              <div className="inst-kpi-icon inst-kpi-icon--blue">
                <Landmark size={20} />
              </div>
              <div>
                <div className="inst-kpi-label">Satuan Kerja (Eselon I)</div>
                <div className="inst-kpi-value">{satkerList.length}</div>
              </div>
            </div>

            <div className="inst-kpi-card">
              <div className="inst-kpi-icon inst-kpi-icon--indigo">
                <Building2 size={20} />
              </div>
              <div>
                <div className="inst-kpi-label">Unit Kerja / Kantor</div>
                <div className="inst-kpi-value">{unitList.length}</div>
              </div>
            </div>

            <div className="inst-kpi-card">
              <div className="inst-kpi-icon inst-kpi-icon--amber">
                <Layers size={20} />
              </div>
              <div>
                <div className="inst-kpi-label">Sub Unit Kerja</div>
                <div className="inst-kpi-value">{subUnitList.length}</div>
              </div>
            </div>

            <div className="inst-kpi-card">
              <div className="inst-kpi-icon inst-kpi-icon--emerald">
                <Users size={20} />
              </div>
              <div>
                <div className="inst-kpi-label">Pegawai Tersinkron</div>
                <div className="inst-kpi-value">{totalPegawaiTersinkron}</div>
              </div>
            </div>
          </div>

          {/* Main Card */}
          <div className="inst-card">
            {/* Tabs Bar */}
            <div className="inst-tabs-bar">
              <div className="inst-tabs-list">
                {[
                  { id: "tree" as ActiveTab, label: "Struktur Pohon", icon: GitBranch },
                  { id: "satker" as ActiveTab, label: `Satuan Kerja (${satkerList.length})`, icon: Landmark },
                  { id: "unit" as ActiveTab, label: `Unit Kerja (${unitList.length})`, icon: Building2 },
                  { id: "subunit" as ActiveTab, label: `Sub Unit Kerja (${subUnitList.length})`, icon: Layers },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inst-tab-btn ${activeTab === tab.id ? "active" : ""}`}
                    >
                      <Icon size={15} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeTab === "tree" && (
                <div className="inst-tree-actions">
                  <button type="button" onClick={expandAll} className="inst-mini-btn">
                    Buka Semua
                  </button>
                  <button type="button" onClick={collapseAll} className="inst-mini-btn">
                    Tutup Semua
                  </button>
                </div>
              )}
            </div>

            {/* Search & Filter Toolbar */}
            <div className="inst-toolbar">
              <div className="inst-search-wrap">
                <Search size={15} className="inst-search-icon" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama instansi, kode kantor, atau lokasi..."
                  className="inst-search-input"
                />
              </div>

              {(activeTab === "unit" || activeTab === "subunit") && (
                <div className="inst-filters-row">
                  <select
                    value={selectedSatker}
                    onChange={(e) => {
                      setSelectedSatker(e.target.value);
                      setSelectedUnit("all");
                    }}
                    className="inst-select"
                  >
                    <option value="all">Semua Satuan Kerja ({satkerList.length})</option>
                    {satkerList.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.kode}] {s.nama}
                      </option>
                    ))}
                  </select>

                  {activeTab === "subunit" && (
                    <select
                      value={selectedUnit}
                      onChange={(e) => setSelectedUnit(e.target.value)}
                      className="inst-select"
                    >
                      <option value="all">Semua Unit Kerja</option>
                      {unitList
                        .filter(
                          (u) =>
                            selectedSatker === "all" ||
                            u.satuan_kerja_id === selectedSatker
                        )
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nama}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Content Area */}
            {isLoading ? (
              <div className="inst-state-box">
                <Loader2 size={28} className="inst-spin" style={{ color: "var(--blue-brand)" }} />
                <span>Memuat struktur instansi...</span>
              </div>
            ) : activeTab === "tree" ? (
              <div className="inst-tree-container">
                {satkerList.map((satker) => {
                  const childUnits = unitList.filter(
                    (u) =>
                      u.satuan_kerja_id === satker.id &&
                      (!q ||
                        u.nama.toLowerCase().includes(q) ||
                        u.kode.toLowerCase().includes(q) ||
                        satker.nama.toLowerCase().includes(q))
                  );
                  if (q && !satker.nama.toLowerCase().includes(q) && childUnits.length === 0) {
                    return null;
                  }
                  const isOpen = !!expandedSatkers[satker.id] || !!q;
                  return (
                    <div key={satker.id} className="inst-satker-node">
                      <button
                        type="button"
                        onClick={() => toggleSatker(satker.id)}
                        className="inst-satker-header"
                      >
                        <div className="inst-satker-left">
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <Landmark size={16} style={{ color: "#1d4ed8", flexShrink: 0 }} />
                          <span className="inst-code-badge">{satker.kode}</span>
                          <span className="inst-satker-title">{satker.nama}</span>
                        </div>
                        <span className="inst-satker-count">{childUnits.length} unit kerja</span>
                      </button>

                      {isOpen && (
                        <div className="inst-unit-list">
                          {childUnits.length === 0 ? (
                            <div className="inst-unit-empty">
                              Belum ada unit kerja tersinkron. Klik &quot;Sync Instansi SI-K&quot; di atas.
                            </div>
                          ) : (
                            childUnits.map((unit) => {
                              const subs = subUnitList.filter(
                                (su) => su.unit_kerja_id === unit.id
                              );
                              const isUnitOpen = !!expandedUnits[unit.id];
                              const isUnitSyncing = syncingUnitKode === unit.kode;
                              return (
                                <div key={unit.id} className="inst-unit-row">
                                  <div className="inst-unit-main">
                                    <button
                                      type="button"
                                      onClick={() => toggleUnit(unit.id)}
                                      className="inst-unit-toggle"
                                    >
                                      {subs.length > 0 ? (
                                        isUnitOpen ? (
                                          <ChevronDown size={14} style={{ color: "#64748b", flexShrink: 0 }} />
                                        ) : (
                                          <ChevronRight size={14} style={{ color: "#64748b", flexShrink: 0 }} />
                                        )
                                      ) : (
                                        <span style={{ width: 14, display: "inline-block" }} />
                                      )}
                                      <Building2 size={15} style={{ color: "#4338ca", flexShrink: 0 }} />
                                      <span className="inst-unit-name">{unit.nama}</span>
                                      <span className="inst-unit-code">({unit.kode})</span>
                                    </button>

                                    <div className="inst-unit-meta">
                                      {subs.length > 0 && (
                                        <span className="inst-pill inst-pill--amber">
                                          {subs.length} sub-unit
                                        </span>
                                      )}
                                      <span
                                        className={`inst-pill ${
                                          unit.total_pegawai > 0
                                            ? "inst-pill--emerald"
                                            : "inst-pill--muted"
                                        }`}
                                      >
                                        {unit.total_pegawai} pegawai
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleSyncUnitPegawai(unit)}
                                        disabled={isUnitSyncing || isSyncingInstansi}
                                        className="inst-sync-unit-btn"
                                      >
                                        <RefreshCw
                                          size={12}
                                          className={isUnitSyncing ? "inst-spin" : ""}
                                        />
                                        <span>{isUnitSyncing ? "Sync..." : "Sync Pegawai"}</span>
                                      </button>
                                    </div>
                                  </div>

                                  {isUnitOpen && subs.length > 0 && (
                                    <div className="inst-subunit-nested">
                                      {subs.map((su) => (
                                        <div key={su.id} className="inst-subunit-item">
                                          <div className="inst-subunit-left">
                                            <Layers size={13} style={{ color: "#d97706" }} />
                                            <span>{su.nama}</span>
                                          </div>
                                          <span className="inst-unit-code">{su.kode}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : activeTab === "satker" ? (
              <div className="inst-table-wrap">
                <table className="inst-table">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Nama Satuan Kerja (Eselon I)</th>
                      <th>Singkatan</th>
                      <th>Instansi Induk</th>
                      <th className="inst-td-center">Unit Kerja</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSatkers.map((s) => (
                      <tr key={s.id}>
                        <td className="inst-td-mono">{s.kode}</td>
                        <td className="inst-td-name">{s.nama}</td>
                        <td>{s.singkatan || "-"}</td>
                        <td>{s.instansi_induk || "Kementerian Perhubungan"}</td>
                        <td className="inst-td-center">
                          <span className="inst-pill inst-pill--blue">{s.total_unit}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : activeTab === "unit" ? (
              <div className="inst-table-wrap">
                <table className="inst-table">
                  <thead>
                    <tr>
                      <th>Kode Kantor</th>
                      <th>Nama Unit Kerja</th>
                      <th>Satuan Kerja Induk</th>
                      <th>Lokasi / Jenis</th>
                      <th className="inst-td-center">Pegawai</th>
                      <th className="inst-td-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUnits.map((unit) => {
                      const isUnitSyncing = syncingUnitKode === unit.kode;
                      return (
                        <tr key={unit.id}>
                          <td className="inst-td-mono">{unit.kode}</td>
                          <td className="inst-td-name">{unit.nama}</td>
                          <td>
                            <span className="inst-pill inst-pill--blue">
                              {unit.satuan_kerja_nama}
                            </span>
                          </td>
                          <td>
                            <div className="inst-loc-cell">
                              <MapPin size={13} style={{ flexShrink: 0 }} />
                              <span>{unit.lokasi || unit.eselon || "-"}</span>
                            </div>
                          </td>
                          <td className="inst-td-center">
                            <span
                              className={`inst-pill ${
                                unit.total_pegawai > 0
                                  ? "inst-pill--emerald"
                                  : "inst-pill--muted"
                              }`}
                            >
                              {unit.total_pegawai}
                            </span>
                          </td>
                          <td className="inst-td-right">
                            <button
                              type="button"
                              onClick={() => handleSyncUnitPegawai(unit)}
                              disabled={isUnitSyncing || isSyncingInstansi}
                              className="inst-sync-unit-btn"
                            >
                              <RefreshCw
                                size={12}
                                className={isUnitSyncing ? "inst-spin" : ""}
                              />
                              <span>{isUnitSyncing ? "Sync..." : "Sync Pegawai"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="inst-table-wrap">
                {filteredSubUnits.length === 0 ? (
                  <div className="inst-state-box">
                    <Layers size={28} style={{ opacity: 0.4 }} />
                    <span>
                      Belum ada data Sub Unit Kerja. Lakukan <strong>Sync Pegawai</strong> pada salah satu Unit Kerja untuk mengisi daftar Sub Unit Kerja dari SI-K.
                    </span>
                  </div>
                ) : (
                  <table className="inst-table">
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Nama Sub Unit Kerja</th>
                        <th>Unit Kerja Induk</th>
                        <th>Satuan Kerja</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSubUnits.map((su) => (
                        <tr key={su.id}>
                          <td className="inst-td-mono">{su.kode}</td>
                          <td className="inst-td-name">{su.nama}</td>
                          <td>{su.unit_kerja_nama}</td>
                          <td>{su.satuan_kerja_nama || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
