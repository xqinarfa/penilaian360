export type SelisihType = "pos-high" | "pos-low" | "neutral" | "neg";

export interface RadarFokusScore {
  id: string;
  label: string;
  shortLabel: string;
  diri: number;
  pihakLain: number;
}

export interface RincianFokusItem {
  id: string;
  fokus: string;
  diri: number;
  atasan: number;
  rekan: number | null;
  bawahan: number | null;
  rekanBawahan?: number | null;
  pihakLain: number;
  selisih: number;
  selisihType: SelisihType;
}

export interface KutipanHambatanItem {
  id: string;
  kutipan: string;
  sumber: string;
}

export interface JawabanButirItem {
  butirId: string;
  kode: string;
  pertanyaan: string;
  fokusId: string;
  fokusTitle: string;
  skor: number;
  catatan?: string;
}

export interface JawabanTerbukaItem {
  id: string;
  fokusTitle: string;
  pertanyaan: string;
  jawaban: string;
  kategoriHambatan?: string;
}

export interface RekapPenilaiJawaban {
  penugasanId: string;
  penilaiNama: string;
  penilaiNip: string;
  penilaiJabatan: string;
  kategori: string;
  kategoriLabel: string;
  status: string;
  submittedAt: string;
  rataRataSkor: number;
  totalJawaban: number;
  jawabanButir: JawabanButirItem[];
  jawabanTerbuka: JawabanTerbukaItem[];
}

export interface AlumniDetailData {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  periode: string;
  penilaiSelesai: number;
  penilaiTotal: number;
  indeksPihakLain: number;
  kategoriPihakLain: string;
  penilaianDiri: number;
  selisihDiriVsPihakLain: number;
  rataRataAngkatan: number;
  persentilAngkatan: number;
  terakhirDiperbarui: string;
  maxScale?: number;
  radarScores: RadarFokusScore[];
  rincianFokus: RincianFokusItem[];
  kutipanHambatan: KutipanHambatanItem[];
  rekapJawabanPenilai?: RekapPenilaiJawaban[];
}
