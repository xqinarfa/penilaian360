package domain

import (
	"context"
)

type RekapFilter struct {
	PeriodeID string
	Pelatihan string
	Tahun     string
	UnitKerja string
	Search    string
}

type RekapFilterOptions struct {
	Pelatihan []string `json:"pelatihan"`
	Tahun     []string `json:"tahun"`
	UnitKerja []string `json:"unitKerja"`
	Periode   []string `json:"periode"`
}

type RekapStats struct {
	AlumniDievaluasi int     `json:"alumniDievaluasi"`
	AlumniTotal      int     `json:"alumniTotal"`
	IndeksRataRata   float64 `json:"indeksRataRata"`
	IndeksKategori   string  `json:"indeksKategori"`
	TingkatPengisian float64 `json:"tingkatPengisian"`
	TrenPengisian    string  `json:"trenPengisian"`
	PeriodeCount     int     `json:"periodeCount"`
	PeriodeListStr   string  `json:"periodeListStr"`
	MaxScale         int     `json:"maxScale"`
}

type FokusEvaluasiItem struct {
	ID       string  `json:"id"`
	Label    string  `json:"label"`
	Latsar   float64 `json:"latsar"`
	ECM      float64 `json:"ecm"`
	PKA      float64 `json:"pka"`
	RataRata float64 `json:"rataRata"`
}

type HambatanItem struct {
	ID              string `json:"id"`
	Label           string `json:"label"`
	Count           int    `json:"count"`
	Percentage      int    `json:"percentage"`
	BarWidthPercent int    `json:"barWidthPercent"`
}

type UnitKerjaHeatmapRow struct {
	ID               string  `json:"id"`
	UnitKerja        string  `json:"unitKerja"`
	Relevansi        float64 `json:"relevansi"`
	Dukungan         float64 `json:"dukungan"`
	Sikap            float64 `json:"sikap"`
	Ketepatan        float64 `json:"ketepatan"`
	Manfaat          float64 `json:"manfaat"`
	RataRata         float64 `json:"rataRata"`
	AlumniCount      int     `json:"alumniCount"`
	IsUnderThreshold bool    `json:"isUnderThreshold,omitempty"`
}

type AlumniHasilIndividu struct {
	ID             string  `json:"id"`
	Nama           string  `json:"nama"`
	NIP            string  `json:"nip"`
	Jabatan        string  `json:"jabatan"`
	Periode        string  `json:"periode"`
	PenilaiSelesai int     `json:"penilaiSelesai"`
	PenilaiTotal   int     `json:"penilaiTotal"`
	Indeks         float64 `json:"indeks"`
	KategoriNilai  string  `json:"kategoriNilai"`
	Status         string  `json:"status"`
}

type RadarFokusScore struct {
	ID         string  `json:"id"`
	Label      string  `json:"label"`
	ShortLabel string  `json:"shortLabel"`
	Diri       float64 `json:"diri"`
	PihakLain  float64 `json:"pihakLain"`
}

type RincianFokusItem struct {
	ID          string   `json:"id"`
	Fokus       string   `json:"fokus"`
	Diri        float64  `json:"diri"`
	Atasan      float64  `json:"atasan"`
	Rekan       *float64 `json:"rekan"`
	Bawahan     *float64 `json:"bawahan"`
	PihakLain   float64  `json:"pihakLain"`
	Selisih     float64  `json:"selisih"`
	SelisihType string   `json:"selisihType"` // "pos-high" | "pos-low" | "neutral" | "neg"
}

type KutipanHambatanItem struct {
	ID      string `json:"id"`
	Kutipan string `json:"kutipan"`
	Sumber  string `json:"sumber"`
}

type JawabanButirItem struct {
	ButirID    string `json:"butirId"`
	Kode       string `json:"kode"`
	Pertanyaan string `json:"pertanyaan"`
	FokusID    string `json:"fokusId"`
	FokusTitle string `json:"fokusTitle"`
	Skor       int    `json:"skor"`
	Catatan    string `json:"catatan,omitempty"`
}

type JawabanTerbukaItem struct {
	ID               string `json:"id"`
	FokusTitle       string `json:"fokusTitle"`
	Pertanyaan       string `json:"pertanyaan"`
	Jawaban          string `json:"jawaban"`
	KategoriHambatan string `json:"kategoriHambatan,omitempty"`
}

type RekapPenilaiJawaban struct {
	PenugasanID    string               `json:"penugasanId"`
	PenilaiNama    string               `json:"penilaiNama"`
	PenilaiNIP     string               `json:"penilaiNip"`
	PenilaiJabatan string               `json:"penilaiJabatan"`
	Kategori       string               `json:"kategori"`
	KategoriLabel  string               `json:"kategoriLabel"`
	Status         string               `json:"status"`
	SubmittedAt    string               `json:"submittedAt"`
	RataRataSkor   float64              `json:"rataRataSkor"`
	TotalJawaban   int                  `json:"totalJawaban"`
	JawabanButir   []JawabanButirItem   `json:"jawabanButir"`
	JawabanTerbuka []JawabanTerbukaItem `json:"jawabanTerbuka"`
}

type AlumniDetailData struct {
	ID                     string                `json:"id"`
	Nama                   string                `json:"nama"`
	NIP                    string                `json:"nip"`
	Jabatan                string                `json:"jabatan"`
	UnitKerja              string                `json:"unitKerja"`
	Periode                string                `json:"periode"`
	PenilaiSelesai         int                   `json:"penilaiSelesai"`
	PenilaiTotal           int                   `json:"penilaiTotal"`
	IndeksPihakLain        float64               `json:"indeksPihakLain"`
	KategoriPihakLain      string                `json:"kategoriPihakLain"`
	PenilaianDiri          float64               `json:"penilaianDiri"`
	SelisihDiriVsPihakLain float64               `json:"selisihDiriVsPihakLain"`
	RataRataAngkatan       float64               `json:"rataRataAngkatan"`
	PersentilAngkatan      int                   `json:"persentilAngkatan"`
	TerakhirDiperbarui     string                `json:"terakhirDiperbarui"`
	MaxScale               int                   `json:"maxScale"`
	RadarScores            []RadarFokusScore     `json:"radarScores"`
	RincianFokus           []RincianFokusItem    `json:"rincianFokus"`
	KutipanHambatan        []KutipanHambatanItem `json:"kutipanHambatan"`
	RekapJawabanPenilai    []RekapPenilaiJawaban `json:"rekapJawabanPenilai"`
}

type DashboardMetrics struct {
	TotalAlumni       int64   `json:"totalAlumni"`
	EvaluasiBerjalan  int64   `json:"evaluasiBerjalan"`
	PenilaianSelesai  int64   `json:"penilaianSelesai"`
	PenilaianTertunda int64   `json:"penilaianTertunda"`
	TingkatPengisian  float64 `json:"tingkatPengisian"`
	IndeksRataRata    float64 `json:"indeksRataRata"`
}

type LaporanRepository interface {
	GetDashboardMetrics(ctx context.Context, year string) (*DashboardMetrics, error)
	GetRekapStats(ctx context.Context, filter RekapFilter) (*RekapStats, error)
	GetFokusList(ctx context.Context, filter RekapFilter) ([]FokusEvaluasiItem, error)
	GetHambatanList(ctx context.Context, filter RekapFilter) ([]HambatanItem, error)
	GetUnitKerjaHeatmap(ctx context.Context, filter RekapFilter) ([]UnitKerjaHeatmapRow, error)
	GetHasilIndividuList(ctx context.Context, filter RekapFilter) ([]AlumniHasilIndividu, error)
	GetFilterOptions(ctx context.Context) (*RekapFilterOptions, error)
	GetDetailIndividu(ctx context.Context, alumniID string) (*AlumniDetailData, error)
}

type LaporanUsecase interface {
	GetDashboard(ctx context.Context, year string) (*DashboardMetrics, error)
	GetRekap(ctx context.Context, filter RekapFilter) (map[string]interface{}, error)
	GetDetailIndividu(ctx context.Context, alumniID string) (*AlumniDetailData, error)
}

