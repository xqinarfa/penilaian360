"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ChevronDown,
  Check,
  Download,
  Upload,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ArrowUpDown,
  Loader2,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import type { PegawaiItem } from "@/types";

interface PegawaiTableProps {
  data: PegawaiItem[];
  selectedEmployee: PegawaiItem | null;
  isLoading?: boolean;
  syncingPegawaiId?: string | null;
  resettingPegawaiId?: string | null;
  onSelectEmployee: (emp: PegawaiItem) => void;
  onDeleteEmployees?: (ids: string[]) => void;
  onSyncPegawai?: (emp: PegawaiItem) => void;
  onResetPassword?: (emp: PegawaiItem) => void;
}

export default function PegawaiTable({
  data,
  selectedEmployee,
  isLoading = false,
  syncingPegawaiId = null,
  resettingPegawaiId = null,
  onSelectEmployee,
  onDeleteEmployees,
  onSyncPegawai,
  onResetPassword,
}: PegawaiTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [unitFilter, setUnitFilter] = useState("Semua unit kerja");
  const [statusFilter, setStatusFilter] = useState("Semua status");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Collect distinct unit kerja from data
  const dynamicUnits = Array.from(
    new Set(data.map((d) => d.unitKerja).filter(Boolean))
  );
  const unitOptions = [
    "Semua unit kerja",
    ...(dynamicUnits.length > 0
      ? dynamicUnits
      : [
          "Ditjen Perhubungan Laut",
          "BPSDM Perhubungan",
          "Ditjen Perhubungan Darat",
          "Sekretariat Jenderal",
          "Inspektorat Jenderal",
          "Ditjen Perhubungan Udara",
        ]),
  ];

  const statusOptions = ["Semua status", "Lengkap", "Rekan kurang", "Atasan kosong"];

  const filteredData = data.filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.nip && item.nip.includes(searchTerm));
    const matchUnit =
      unitFilter === "Semua unit kerja" || item.unitKerja.includes(unitFilter);
    const matchStatus =
      statusFilter === "Semua status" || item.statusRelasi === statusFilter;
    return matchSearch && matchUnit && matchStatus;
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredData.map((d) => d.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAllSelected =
    filteredData.length > 0 && selectedIds.length === filteredData.length;

  return (
    <div className="dash-pegawai-table-container">
      {/* Filter Bar */}
      <div className="dash-filter-bar">
        <div className="dash-filter-search-box">
          <Search size={16} className="dash-search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder="Cari nama atau NIP..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="dash-filter-search-input"
            aria-label="Cari nama atau NIP"
          />
        </div>

        <div className="dash-filter-select-wrapper">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="dash-filter-select"
            aria-label="Filter unit kerja"
          >
            {unitOptions.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
        </div>

        <div className="dash-filter-select-wrapper">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="dash-filter-select"
            aria-label="Filter status relasi"
          >
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
        </div>
      </div>

      {/* Bulk Action Bar (Muncul saat ada pegawai yang dicentang) */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            className="dash-bulk-bar"
            role="region"
            aria-label="Aksi Massal"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
          >
            <div className="dash-bulk-left">
              <div className="dash-bulk-check-box" aria-hidden="true">
                <Check size={12} strokeWidth={3} />
              </div>
              <span className="dash-bulk-count">
                <strong>{selectedIds.length}</strong> pegawai dipilih
              </span>
            </div>

            <div className="dash-bulk-right">
              <motion.button
                type="button"
                className="dash-btn-bulk"
                onClick={() => {
                  const exportData = data.filter((d) => selectedIds.includes(d.id));
                  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `pegawai-export-${Date.now()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
              >
                <Download size={14} aria-hidden="true" />
                <span>Ekspor</span>
              </motion.button>

              <motion.button
                type="button"
                className="dash-btn-bulk danger"
                onClick={() => {
                  if (
                    confirm(
                      `Apakah Anda yakin ingin menghapus ${selectedIds.length} pegawai terpilih?`
                    )
                  ) {
                    onDeleteEmployees && onDeleteEmployees(selectedIds);
                    setSelectedIds([]);
                  }
                }}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>Hapus</span>
              </motion.button>

              <motion.button
                type="button"
                className="dash-btn-bulk-close"
                onClick={() => setSelectedIds([])}
                aria-label="Batal pilih"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
              >
                <X size={16} />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Data Table */}
      <div className="dash-card dash-table-card">
        <div className="dash-table-wrapper">
          <table className="dash-data-table">
            <thead>
              <tr>
                <th style={{ width: "48px" }} scope="col">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="dash-table-checkbox"
                    aria-label="Pilih semua baris"
                  />
                </th>
                <th scope="col">
                  <div className="dash-th-content active-col">
                    <span>NAMA / NIP</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </div>
                </th>
                <th scope="col">
                  <div className="dash-th-content">
                    <span>JABATAN</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </div>
                </th>
                <th scope="col">
                  <div className="dash-th-content">
                    <span>UNIT KERJA</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </div>
                </th>
                <th scope="col">
                  <div className="dash-th-content">
                    <span>RELASI KERJA</span>
                    <ArrowUpDown size={12} aria-hidden="true" />
                  </div>
                </th>
                {(onSyncPegawai || onResetPassword) && (
                  <th scope="col" style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <span>AKSI</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={onSyncPegawai || onResetPassword ? 6 : 5} className="py-12 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 size={24} className="animate-spin text-primary-600" />
                      <span className="text-sm">Memuat data pegawai dari server...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={onSyncPegawai || onResetPassword ? 6 : 5} className="py-12 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <AlertCircle size={24} className="text-muted mb-1" />
                      <span className="text-sm font-medium">Tidak ada pegawai ditemukan</span>
                      <span className="text-xs text-muted">
                        Coba sesuaikan kata kunci pencarian atau filter unit kerja.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredData.map((emp) => {
                  const isSelected = selectedIds.includes(emp.id);
                  const isActiveRow = selectedEmployee?.id === emp.id;

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => onSelectEmployee(emp)}
                      className={`dash-table-clickable-row ${isActiveRow ? "row-active-blue" : ""}`}
                    >
                      <td onClick={(e) => handleToggleRow(emp.id, e)}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="dash-table-checkbox"
                          aria-label={`Pilih ${emp.nama}`}
                        />
                      </td>

                      <td>
                        <div className="dash-cell-employee">
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span className="dash-emp-name">{emp.nama}</span>
                            {emp.role && (
                              <span
                                style={{
                                  fontSize: "0.65rem",
                                  fontWeight: 700,
                                  padding: "1px 7px",
                                  borderRadius: "9999px",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.025em",
                                  background:
                                    emp.role === "super_admin"
                                      ? "#fae8ff"
                                      : emp.role === "admin"
                                      ? "#fee2e2"
                                      : "#f1f5f9",
                                  color:
                                    emp.role === "super_admin"
                                      ? "#86198f"
                                      : emp.role === "admin"
                                      ? "#991b1b"
                                      : "#475569",
                                }}
                              >
                                {emp.role === "super_admin"
                                  ? "Super Admin"
                                  : emp.role === "admin"
                                  ? "Admin"
                                  : "Pegawai"}
                              </span>
                            )}
                            {(emp.statusLabels
                              ? emp.statusLabels
                              : (emp.statusPegawai || "")
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter((s) => s === "Alumni" || s === "Evaluator")
                            ).map((lbl) => (
                              <span
                                key={lbl}
                                style={{
                                  fontSize: "0.65rem",
                                  fontWeight: 600,
                                  padding: "1px 7px",
                                  borderRadius: "9999px",
                                  background:
                                    lbl === "Alumni" ? "#e0e7ff" : "#fef3c7",
                                  color:
                                    lbl === "Alumni" ? "#3730a3" : "#92400e",
                                }}
                              >
                                {lbl}
                              </span>
                            ))}
                          </div>
                          <span className="dash-emp-nip mono-font">{emp.nip || "-"}</span>
                        </div>
                      </td>

                      <td>
                        <span className="dash-cell-text">{emp.jabatan || "-"}</span>
                      </td>

                      <td>
                        <span className="dash-cell-text">{emp.unitKerja || "-"}</span>
                      </td>

                      <td>
                        {emp.statusRelasi === "Lengkap" && (
                          <span className="dash-status-pill connected">
                            <CheckCircle2 size={12} color="#047857" aria-hidden="true" />
                            <span>Lengkap</span>
                          </span>
                        )}
                        {emp.statusRelasi === "Rekan kurang" && (
                          <span className="dash-status-pill partial">
                            <AlertTriangle size={12} color="#92400e" aria-hidden="true" />
                            <span>Rekan kurang</span>
                          </span>
                        )}
                        {emp.statusRelasi === "Atasan kosong" && (
                          <span className="dash-status-pill urgent">
                            <AlertCircle size={12} color="#dc2626" aria-hidden="true" />
                            <span>Atasan kosong</span>
                          </span>
                        )}
                      </td>

                      {(onSyncPegawai || onResetPassword) && (
                        <td
                          onClick={(e) => e.stopPropagation()}
                          style={{ textAlign: "right", whiteSpace: "nowrap" }}
                        >
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            {onSyncPegawai && (
                              <button
                                type="button"
                                disabled={syncingPegawaiId === emp.id || !emp.nip}
                                onClick={() => onSyncPegawai(emp)}
                                title={`Sinkronkan data ${emp.nama} dengan SI-K`}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  padding: "4px 8px",
                                  fontSize: "11.5px",
                                  fontWeight: 600,
                                  borderRadius: 7,
                                  border: "1px solid #bfdbfe",
                                  background: "#eff6ff",
                                  color: "#1d4ed8",
                                  cursor: syncingPegawaiId === emp.id || !emp.nip ? "not-allowed" : "pointer",
                                  opacity: syncingPegawaiId === emp.id || !emp.nip ? 0.6 : 1,
                                }}
                              >
                                <RefreshCw
                                  size={12}
                                  className={syncingPegawaiId === emp.id ? "animate-spin" : ""}
                                />
                                <span>Sync</span>
                              </button>
                            )}

                            {onResetPassword && (
                              <button
                                type="button"
                                disabled={resettingPegawaiId === emp.id || !emp.nip}
                                onClick={() => onResetPassword(emp)}
                                title={`Reset kata sandi ${emp.nama} ke NIP (${emp.nip})`}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  padding: "4px 8px",
                                  fontSize: "11.5px",
                                  fontWeight: 600,
                                  borderRadius: 7,
                                  border: "1px solid #fde68a",
                                  background: "#fffbeb",
                                  color: "#b45309",
                                  cursor: resettingPegawaiId === emp.id || !emp.nip ? "not-allowed" : "pointer",
                                  opacity: resettingPegawaiId === emp.id || !emp.nip ? 0.6 : 1,
                                }}
                              >
                                {resettingPegawaiId === emp.id ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <KeyRound size={12} />
                                )}
                                <span>Reset PW</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="dash-table-footer">
          <div className="dash-pagination-info">
            Menampilkan <strong>{filteredData.length > 0 ? `1–${filteredData.length}` : "0"}</strong> dari {data.length} pegawai
          </div>

          <div className="dash-pagination-controls">
            <div className="dash-pagesize-select-wrapper">
              <select className="dash-pagesize-select" defaultValue="25" aria-label="Jumlah per halaman">
                <option value="10">10 / hal</option>
                <option value="25">25 / hal</option>
                <option value="50">50 / hal</option>
              </select>
              <ChevronDown size={12} className="dash-select-chevron" aria-hidden="true" />
            </div>

            <div className="dash-pagination-btns">
              <button type="button" className="dash-btn-page" disabled>
                Sebelumnya
              </button>
              <button type="button" className="dash-btn-page" disabled={filteredData.length <= 25}>
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
