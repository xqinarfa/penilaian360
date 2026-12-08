export interface RekapStats {
  alumniDievaluasi: number;
  alumniTotal: number;
  indeksRataRata: number;
  indeksKategori: string;
  tingkatPengisian: number;
  trenPengisian: string;
  periodeCount: number;
  periodeListStr: string;
  maxScale?: number;
}

export interface FokusEvaluasiItem {
  id: string;
  label: string;
  latsar: number;
  ecm: number;
  pka: number;
  rataRata?: number;
}

export interface HambatanItem {
  id: string;
  label: string;
  count?: number;
  percentage: number;
  barWidthPercent: number;
}

export interface UnitKerjaHeatmapRow {
  id: string;
  unitKerja: string;
  relevansi: number;
  dukungan: number;
  sikap: number;
  ketepatan: number;
  manfaat: number;
  rataRata: number;
  alumniCount: number;
  isUnderThreshold?: boolean;
}

export interface AlumniHasilIndividu {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  periode: string;
  penilaiSelesai: number;
  penilaiTotal: number;
  indeks: number;
  kategoriNilai: string;
  status: string;
}

export interface RekapFilterOptions {
  pelatihan: string[];
  tahun: string[];
  unitKerja: string[];
  periode: string[];
}

export interface LaporanRekapResponse {
  stats: RekapStats;
  fokusList: FokusEvaluasiItem[];
  hambatanList: HambatanItem[];
  unitKerjaList: UnitKerjaHeatmapRow[];
  hasilIndividuList: AlumniHasilIndividu[];
  filterOptions?: RekapFilterOptions;
}

export const EMPTY_REKAP_STATS: RekapStats = {
  alumniDievaluasi: 0,
  alumniTotal: 0,
  indeksRataRata: 0,
  indeksKategori: "Belum Dinilai",
  tingkatPengisian: 0,
  trenPengisian: "Belum ada penugasan",
  periodeCount: 0,
  periodeListStr: "Belum ada periode",
  maxScale: 5,
};
