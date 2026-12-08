import React from "react";
import { Search, ChevronDown } from "lucide-react";

interface IndividuFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  periodeFilter: string;
  onPeriodeChange: (val: string) => void;
  periodeOptions?: string[];
}

export const IndividuFilterBar: React.FC<IndividuFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  periodeFilter,
  onPeriodeChange,
  periodeOptions = [],
}) => {
  return (
    <div className="hl-card hl-filter-card">
      <div className="hl-filter-grid-2">
        {/* Search */}
        <div className="hl-search-field-wrap">
          <Search size={16} className="hl-search-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama, NIP, atau jabatan alumni…"
            className="hl-search-input"
          />
        </div>

        {/* Filter Periode */}
        <div className="hl-select-wrapper">
          <select
            aria-label="Filter periode"
            value={periodeFilter}
            onChange={(e) => onPeriodeChange(e.target.value)}
            className="hl-select-field"
          >
            <option value="Semua periode">Semua periode</option>
            {periodeOptions.map((opt) => (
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
