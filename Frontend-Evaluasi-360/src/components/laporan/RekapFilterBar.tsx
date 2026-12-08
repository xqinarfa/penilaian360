import React from "react";
import { ChevronDown } from "lucide-react";

interface RekapFilterBarProps {
  pelatihan: string;
  onPelatihanChange: (val: string) => void;
  tahun: string;
  onTahunChange: (val: string) => void;
  unitKerja: string;
  onUnitKerjaChange: (val: string) => void;
  pelatihanOptions?: string[];
  tahunOptions?: string[];
  unitKerjaOptions?: string[];
}

export const RekapFilterBar: React.FC<RekapFilterBarProps> = ({
  pelatihan,
  onPelatihanChange,
  tahun,
  onTahunChange,
  unitKerja,
  onUnitKerjaChange,
  pelatihanOptions = [],
  tahunOptions = [],
  unitKerjaOptions = [],
}) => {
  return (
    <div className="hl-card hl-filter-card">
      <div className="hl-filter-grid-3">
        {/* Filter Pelatihan */}
        <div className="hl-select-wrapper">
          <select
            aria-label="Filter pelatihan"
            value={pelatihan}
            onChange={(e) => onPelatihanChange(e.target.value)}
            className="hl-select-field"
          >
            <option value="Semua pelatihan">Semua pelatihan</option>
            {pelatihanOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="hl-select-chevron" />
        </div>

        {/* Filter Tahun */}
        <div className="hl-select-wrapper">
          <select
            aria-label="Filter tahun"
            value={tahun}
            onChange={(e) => onTahunChange(e.target.value)}
            className="hl-select-field"
          >
            <option value="Semua tahun">Semua tahun</option>
            {tahunOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="hl-select-chevron" />
        </div>

        {/* Filter Unit Kerja */}
        <div className="hl-select-wrapper">
          <select
            aria-label="Filter unit kerja"
            value={unitKerja}
            onChange={(e) => onUnitKerjaChange(e.target.value)}
            className="hl-select-field"
          >
            <option value="Semua unit kerja">Semua unit kerja</option>
            {unitKerjaOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="hl-select-chevron" />
        </div>
      </div>
    </div>
  );
};
