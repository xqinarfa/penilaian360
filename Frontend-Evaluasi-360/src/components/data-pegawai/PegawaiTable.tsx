"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ChevronDown,
  Check,
  Download,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ArrowUpDown,
  Loader2,
  RefreshCw,
  KeyRound,
  Shield,
} from "lucide-react";
import type { PegawaiItem } from "@/types";
import type {
  RefSatuanKerjaItem,
  RefUnitKerjaItem,
  RefSubUnitKerjaItem,
} from "@/lib/api";

interface PegawaiTableProps {
  data: PegawaiItem[];
  satuanKerjaList?: RefSatuanKerjaItem[];
  unitKerjaList?: RefUnitKerjaItem[];
  subUnitKerjaList?: RefSubUnitKerjaItem[];
  selectedEmployee: PegawaiItem | null;
  isLoading?: boolean;
  isSuperAdmin?: boolean;
  syncingPegawaiId?: string | null;
  resettingPegawaiId?: string | null;
  updatingRolePegawaiId?: string | null;
  isBulkUpdatingRole?: boolean;
  onSelectEmployee: (emp: PegawaiItem) => void;
  onDeleteEmployees?: (ids: string[]) => void;
  onSyncPegawai?: (emp: PegawaiItem) => void;
  onResetPassword?: (emp: PegawaiItem) => void;
  onChangeRole?: (
    emp: PegawaiItem,
    role: "pegawai" | "admin" | "super_admin"
  ) => Promise<void>;
  onBulkChangeRole?: (
    ids: string[],
    role: "pegawai" | "admin" | "super_admin"
  ) => Promise<void>;
}

const norm = (val?: string) => (val || "").trim().toLowerCase();

export default function PegawaiTable({
  data,
  satuanKerjaList = [],
  unitKerjaList = [],
  subUnitKerjaList = [],
  selectedEmployee,
  isLoading = false,
  isSuperAdmin = false,
  syncingPegawaiId = null,
  resettingPegawaiId = null,
  updatingRolePegawaiId = null,
  isBulkUpdatingRole = false,
  onSelectEmployee,
  onDeleteEmployees,
  onSyncPegawai,
  onResetPassword,
  onChangeRole,
  onBulkChangeRole,
}: PegawaiTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [satkerFilter, setSatkerFilter] = useState("all");
  const [unitFilter, setUnitFilter] = useState("all");
  const [subUnitFilter, setSubUnitFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openRoleMenuId, setOpenRoleMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!openRoleMenuId) return;
    const handleOutsideClick = () => setOpenRoleMenuId(null);
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [openRoleMenuId]);
  const showAksiCol = !!(
    onSyncPegawai ||
    onResetPassword ||
    (isSuperAdmin && onChangeRole)
  );

  // Lookup maps for resolving hierarchy on employees whose satuanKerja isn't stored yet
  const unitByNameMap = useMemo(() => {
    const map = new Map<string, RefUnitKerjaItem>();
    for (const u of unitKerjaList) {
      map.set(norm(u.nama), u);
    }
    return map;
  }, [unitKerjaList]);

  const satkerByIdMap = useMemo(() => {
    const map = new Map<string, RefSatuanKerjaItem>();
    for (const s of satuanKerjaList) {
      map.set(s.id, s);
    }
    return map;
  }, [satuanKerjaList]);

  const resolveEmpSatker = (item: PegawaiItem): { id: string; nama: string } => {
    const rawSatker = (item.satuanKerja || "").trim();
    if (rawSatker) {
      const matched = satuanKerjaList.find(
        (s) =>
          norm(s.nama) === norm(rawSatker) ||
          (s.singkatan && norm(s.singkatan) === norm(rawSatker)) ||
          norm(s.nama).includes(norm(rawSatker)) ||
          norm(rawSatker).includes(norm(s.nama))
      );
      return matched
        ? { id: matched.id, nama: matched.nama }
        : { id: `raw:${norm(rawSatker)}`, nama: rawSatker };
    }

    const unitNorm = norm(item.unitKerja);
    if (unitNorm) {
      const matchedUnit = unitByNameMap.get(unitNorm);
      if (matchedUnit) {
        return {
          id: matchedUnit.satuan_kerja_id,
          nama: matchedUnit.satuan_kerja_nama,
        };
      }
      const matchedSatkerDirect = satuanKerjaList.find(
        (s) =>
          norm(s.nama) === unitNorm ||
          (s.singkatan && norm(s.singkatan) === unitNorm) ||
          (s.singkatan && unitNorm.includes(norm(s.singkatan))) ||
          unitNorm.includes(norm(s.nama))
      );
      if (matchedSatkerDirect) {
        return { id: matchedSatkerDirect.id, nama: matchedSatkerDirect.nama };
      }
    }

    return { id: "", nama: "" };
  };

  // 1. Satuan Kerja options
  const satkerOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string }[] = [];

    for (const s of satuanKerjaList) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        opts.push({ value: s.id, label: s.nama });
      }
    }
    for (const emp of data) {
      const resolved = resolveEmpSatker(emp);
      if (resolved.id && !seen.has(resolved.id)) {
        seen.add(resolved.id);
        opts.push({ value: resolved.id, label: resolved.nama });
      }
    }
    return opts;
  }, [satuanKerjaList, unitByNameMap, data]);

  // 2. Unit Kerja options (cascading from Satuan Kerja)
  const unitOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string }[] = [];

    for (const u of unitKerjaList) {
      if (satkerFilter !== "all" && u.satuan_kerja_id !== satkerFilter) continue;
      const key = norm(u.nama);
      if (key && !seen.has(key)) {
        seen.add(key);
        opts.push({ value: u.nama, label: u.nama });
      }
    }

    for (const emp of data) {
      const empUnit = (emp.unitKerja || "").trim();
      if (!empUnit) continue;
      if (satkerFilter !== "all") {
        const resolved = resolveEmpSatker(emp);
        if (resolved.id !== satkerFilter) continue;
      }
      const key = norm(empUnit);
      if (!seen.has(key)) {
        seen.add(key);
        opts.push({ value: empUnit, label: empUnit });
      }
    }

    return opts.sort((a, b) => a.label.localeCompare(b.label, "id"));
  }, [unitKerjaList, data, satkerFilter, satuanKerjaList, unitByNameMap]);

  // 3. Sub Unit Kerja options (cascading from Satuan Kerja & Unit Kerja)
  const subUnitOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string }[] = [];

    const selectedUnitRef = unitFilter !== "all" ? unitByNameMap.get(norm(unitFilter)) : undefined;

    for (const su of subUnitKerjaList) {
      if (satkerFilter !== "all" && su.satuan_kerja_id && su.satuan_kerja_id !== satkerFilter) {
        continue;
      }
      if (unitFilter !== "all") {
        const matchById = selectedUnitRef && su.unit_kerja_id === selectedUnitRef.id;
        const matchByName = norm(su.unit_kerja_nama) === norm(unitFilter);
        if (!matchById && !matchByName) continue;
      }
      const key = norm(su.nama);
      if (key && !seen.has(key)) {
        seen.add(key);
        opts.push({ value: su.nama, label: su.nama });
      }
    }

    for (const emp of data) {
      const empSub = (emp.subUnitKerja || "").trim();
      if (!empSub) continue;
      if (satkerFilter !== "all") {
        const resolved = resolveEmpSatker(emp);
        if (resolved.id !== satkerFilter) continue;
      }
      if (unitFilter !== "all" && norm(emp.unitKerja) !== norm(unitFilter)) {
        continue;
      }
      const key = norm(empSub);
      if (!seen.has(key)) {
        seen.add(key);
        opts.push({ value: empSub, label: empSub });
      }
    }

    return opts.sort((a, b) => a.label.localeCompare(b.label, "id"));
  }, [subUnitKerjaList, data, satkerFilter, unitFilter, satuanKerjaList, unitByNameMap]);

  const hasActiveFilter =
    satkerFilter !== "all" || unitFilter !== "all" || subUnitFilter !== "all";

  const filteredData = data.filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.nip && item.nip.includes(searchTerm));

    let matchSatker = true;
    if (satkerFilter !== "all") {
      const resolved = resolveEmpSatker(item);
      const selectedSatkerObj = satkerByIdMap.get(satkerFilter);
      matchSatker =
        resolved.id === satkerFilter ||
        (!!selectedSatkerObj &&
          (norm(resolved.nama) === norm(selectedSatkerObj.nama) ||
            norm(item.unitKerja) === norm(selectedSatkerObj.nama) ||
            (!!selectedSatkerObj.singkatan &&
              norm(item.unitKerja).includes(norm(selectedSatkerObj.singkatan)))));
    }

    const matchUnit =
      unitFilter === "all" ||
      norm(item.unitKerja) === norm(unitFilter) ||
      norm(item.unitKerja).includes(norm(unitFilter));

    const matchSubUnit =
      subUnitFilter === "all" ||
      norm(item.subUnitKerja) === norm(subUnitFilter) ||
      norm(item.subUnitKerja).includes(norm(subUnitFilter));

    return matchSearch && matchSatker && matchUnit && matchSubUnit;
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
            value={satkerFilter}
            onChange={(e) => {
              setSatkerFilter(e.target.value);
              setUnitFilter("all");
              setSubUnitFilter("all");
            }}
            className="dash-filter-select"
            aria-label="Filter Satuan Kerja"
          >
            <option value="all">Semua Satuan Kerja</option>
            {satkerOptions.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
        </div>

        <div className="dash-filter-select-wrapper">
          <select
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setSubUnitFilter("all");
            }}
            className="dash-filter-select"
            aria-label="Filter Unit Kerja"
          >
            <option value="all">Semua Unit Kerja</option>
            {unitOptions.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
        </div>

        <div className="dash-filter-select-wrapper">
          <select
            value={subUnitFilter}
            onChange={(e) => setSubUnitFilter(e.target.value)}
            className="dash-filter-select"
            aria-label="Filter Sub Unit Kerja"
          >
            <option value="all">Semua Sub Unit Kerja</option>
            {subUnitOptions.map((su) => (
              <option key={su.value} value={su.value}>
                {su.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="dash-select-chevron" aria-hidden="true" />
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => {
              setSatkerFilter("all");
              setUnitFilter("all");
              setSubUnitFilter("all");
            }}
            className="dash-filter-reset-btn"
            title="Reset filter Satuan Kerja, Unit Kerja, dan Sub Unit Kerja"
          >
            <X size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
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
              {isSuperAdmin && onBulkChangeRole && (
                <>
                  <motion.button
                    type="button"
                    className="dash-btn-bulk"
                    disabled={isBulkUpdatingRole}
                    onClick={async () => {
                      if (
                        confirm(
                          `Tetapkan ${selectedIds.length} pegawai terpilih sebagai Admin?`
                        )
                      ) {
                        await onBulkChangeRole(selectedIds, "admin");
                        setSelectedIds([]);
                      }
                    }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    title="Tetapkan pegawai terpilih menjadi Admin"
                  >
                    <Shield size={14} aria-hidden="true" />
                    <span>Jadikan Admin</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    className="dash-btn-bulk"
                    disabled={isBulkUpdatingRole}
                    onClick={async () => {
                      if (
                        confirm(
                          `Tetapkan ${selectedIds.length} pegawai terpilih sebagai Super Admin?`
                        )
                      ) {
                        await onBulkChangeRole(selectedIds, "super_admin");
                        setSelectedIds([]);
                      }
                    }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    title="Tetapkan pegawai terpilih menjadi Super Admin"
                  >
                    <Shield size={14} aria-hidden="true" />
                    <span>Jadikan Super Admin</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    className="dash-btn-bulk"
                    disabled={isBulkUpdatingRole}
                    onClick={async () => {
                      if (
                        confirm(
                          `Kembalikan ${selectedIds.length} pegawai terpilih ke role Pegawai?`
                        )
                      ) {
                        await onBulkChangeRole(selectedIds, "pegawai");
                        setSelectedIds([]);
                      }
                    }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    title="Kembalikan pegawai terpilih menjadi Pegawai"
                  >
                    <span>Set Pegawai</span>
                  </motion.button>
                </>
              )}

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
                {showAksiCol && (
                  <th scope="col" style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <span>AKSI</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={showAksiCol ? 6 : 5} className="py-12 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 size={24} className="animate-spin text-primary-600" />
                      <span className="text-sm">Memuat data pegawai dari server...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={showAksiCol ? 6 : 5} className="py-12 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <AlertCircle size={24} className="text-muted mb-1" />
                      <span className="text-sm font-medium">Tidak ada pegawai ditemukan</span>
                      <span className="text-xs text-muted">
                        Coba sesuaikan kata kunci pencarian atau filter Satuan Kerja, Unit Kerja, dan Sub Unit Kerja.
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
                        <div className="dash-cell-employee">
                          <span className="dash-cell-text">{emp.unitKerja || "-"}</span>
                          {emp.subUnitKerja && (
                            <span className="dash-emp-nip">{emp.subUnitKerja}</span>
                          )}
                        </div>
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

                      {showAksiCol && (
                        <td
                          onClick={(e) => e.stopPropagation()}
                          style={{ textAlign: "right", whiteSpace: "nowrap" }}
                        >
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, position: "relative" }}>
                            {isSuperAdmin && onChangeRole && (
                              <div style={{ position: "relative", display: "inline-block" }}>
                                <button
                                  type="button"
                                  disabled={updatingRolePegawaiId === emp.id}
                                  onClick={() =>
                                    setOpenRoleMenuId((prev) =>
                                      prev === emp.id ? null : emp.id
                                    )
                                  }
                                  title={`Atur role ${emp.nama} (Pegawai / Admin / Super Admin)`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "4px 8px",
                                    fontSize: "11.5px",
                                    fontWeight: 600,
                                    borderRadius: 7,
                                    border: "1px solid #d8b4fe",
                                    background: "#faf5ff",
                                    color: "#7e22ce",
                                    cursor:
                                      updatingRolePegawaiId === emp.id
                                        ? "wait"
                                        : "pointer",
                                    opacity: updatingRolePegawaiId === emp.id ? 0.65 : 1,
                                  }}
                                >
                                  {updatingRolePegawaiId === emp.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <Shield size={12} />
                                  )}
                                  <span>Set Role</span>
                                  <ChevronDown size={11} />
                                </button>

                                {openRoleMenuId === emp.id && (
                                  <div
                                    style={{
                                      position: "absolute",
                                      right: 0,
                                      top: "calc(100% + 4px)",
                                      zIndex: 40,
                                      minWidth: 148,
                                      background: "#ffffff",
                                      border: "1px solid #e2e8f0",
                                      borderRadius: 9,
                                      boxShadow:
                                        "0 10px 25px -5px rgba(15, 23, 42, 0.14)",
                                      padding: 4,
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: 2,
                                      textAlign: "left",
                                    }}
                                  >
                                    {(
                                      [
                                        {
                                          value: "pegawai",
                                          label: "Pegawai",
                                          color: "#475569",
                                        },
                                        {
                                          value: "admin",
                                          label: "Admin",
                                          color: "#b91c1c",
                                        },
                                        {
                                          value: "super_admin",
                                          label: "Super Admin",
                                          color: "#7e22ce",
                                        },
                                      ] as const
                                    ).map((opt) => {
                                      const currentRole =
                                        emp.role === "super_admin" ||
                                        emp.role === "admin"
                                          ? emp.role
                                          : "pegawai";
                                      const isCurrent = currentRole === opt.value;
                                      return (
                                        <button
                                          key={opt.value}
                                          type="button"
                                          onClick={async () => {
                                            setOpenRoleMenuId(null);
                                            if (!isCurrent) {
                                              await onChangeRole(emp, opt.value);
                                            }
                                          }}
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 8,
                                            width: "100%",
                                            padding: "6px 8px",
                                            fontSize: "12px",
                                            fontWeight: isCurrent ? 700 : 500,
                                            borderRadius: 6,
                                            border: "none",
                                            background: isCurrent
                                              ? "#f1f5f9"
                                              : "transparent",
                                            color: opt.color,
                                            cursor: "pointer",
                                          }}
                                        >
                                          <span>{opt.label}</span>
                                          {isCurrent && <Check size={12} />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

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
