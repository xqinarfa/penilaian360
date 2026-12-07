package domain

import (
	"context"
	"time"
)

// RefSatuanKerja represents an Eselon I / Satuan Kerja (Instansi Induk) in Kemenhub.
type RefSatuanKerja struct {
	ID            string    `json:"id" gorm:"column:id;primaryKey"`
	Kode          string    `json:"kode" gorm:"column:kode;uniqueIndex;not null"`
	Nama          string    `json:"nama" gorm:"column:nama;not null"`
	Singkatan     string    `json:"singkatan,omitempty" gorm:"column:singkatan"`
	InstansiInduk string    `json:"instansi_induk,omitempty" gorm:"column:instansi_induk;default:'Kementerian Perhubungan'"`
	Alamat        string    `json:"alamat,omitempty" gorm:"column:alamat"`
	Telepon       string    `json:"telepon,omitempty" gorm:"column:telepon"`
	TotalUnit     int64     `json:"total_unit" gorm:"-"`
	TotalPegawai  int64     `json:"total_pegawai" gorm:"-"`
	CreatedAt     time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt     time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

func (RefSatuanKerja) TableName() string {
	return "ref_satuan_kerja"
}

// RefUnitKerja represents an office / Unit Kerja under a Satuan Kerja from SIK.
type RefUnitKerja struct {
	ID              string    `json:"id" gorm:"column:id;primaryKey"`
	Kode            string    `json:"kode" gorm:"column:kode;uniqueIndex;not null"`
	Nama            string    `json:"nama" gorm:"column:nama;not null"`
	SatuanKerjaID   string    `json:"satuan_kerja_id" gorm:"column:satuan_kerja_id"`
	SatuanKerjaNama string    `json:"satuan_kerja_nama" gorm:"column:satuan_kerja_nama;not null"`
	Eselon          string    `json:"eselon,omitempty" gorm:"column:eselon"`
	Lokasi          string    `json:"lokasi,omitempty" gorm:"column:lokasi"`
	Alamat          string    `json:"alamat,omitempty" gorm:"column:alamat"`
	TotalPegawai    int64     `json:"total_pegawai" gorm:"-"`
	TotalSubUnit    int64     `json:"total_sub_unit_kerja" gorm:"-"`
	CreatedAt       time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt       time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

func (RefUnitKerja) TableName() string {
	return "ref_unit_kerja"
}

// RefSubUnitKerja represents a sub-unit / division / section under a Unit Kerja.
type RefSubUnitKerja struct {
	ID              string    `json:"id" gorm:"column:id;primaryKey"`
	Kode            string    `json:"kode" gorm:"column:kode;uniqueIndex;not null"`
	Nama            string    `json:"nama" gorm:"column:nama;not null"`
	UnitKerjaID     string    `json:"unit_kerja_id" gorm:"column:unit_kerja_id;not null"`
	UnitKerjaNama   string    `json:"unit_kerja_nama" gorm:"column:unit_kerja_nama;not null"`
	SatuanKerjaID   string    `json:"satuan_kerja_id" gorm:"column:satuan_kerja_id"`
	SatuanKerjaNama string    `json:"satuan_kerja_nama" gorm:"column:satuan_kerja_nama"`
	Deskripsi       string    `json:"deskripsi,omitempty" gorm:"column:deskripsi"`
	TotalPegawai    int64     `json:"total_pegawai" gorm:"-"`
	CreatedAt       time.Time `json:"created_at" gorm:"column:created_at;autoCreateTime"`
	UpdatedAt       time.Time `json:"updated_at" gorm:"column:updated_at;autoUpdateTime"`
}

func (RefSubUnitKerja) TableName() string {
	return "ref_sub_unit_kerja"
}

// SIKPegawaiRecord is the normalized employee payload mapped from SIK SOAP API.
type SIKPegawaiRecord struct {
	NIP               string `json:"nip"`
	Nama              string `json:"nama"`
	Email             string `json:"email"`
	Phone             string `json:"phone"`
	Jabatan           string `json:"jabatan"`
	JenisJabatan      string `json:"jenis_jabatan,omitempty"`
	UnitKerja         string `json:"unit_kerja"`
	SubUnitKerja      string `json:"sub_unit_kerja,omitempty"`
	SubUnitKerjaKode  string `json:"sub_unit_kerja_kode,omitempty"`
	SatuanKerja       string `json:"satuan_kerja,omitempty"`
	Pangkat           string `json:"pangkat,omitempty"`
	Golongan          string `json:"golongan,omitempty"`
	Eselon            string `json:"eselon,omitempty"`
	StatusKepegawaian string `json:"status_kepegawaian,omitempty"`
	AvatarURL         string `json:"avatar_url,omitempty"`
}

// SIKSyncRequest holds options for unit-based or multiple-unit pegawai synchronization.
type SIKSyncRequest struct {
	UnitKerjaIDs   []string `json:"unit_kerja_ids,omitempty"`
	UnitKerjaNames []string `json:"unit_kerja_names,omitempty"`
	TriggeredBy    string   `json:"triggered_by,omitempty"`
}

// UnitSyncResult represents the sync outcome for a specific Unit Kerja.
type UnitSyncResult struct {
	UnitKerjaID   string `json:"unit_kerja_id"`
	UnitKerjaNama string `json:"unit_kerja_nama"`
	TotalPegawai  int64  `json:"total_pegawai"`
	Inserted      int64  `json:"inserted"`
	Updated       int64  `json:"updated"`
	Unchanged     int64  `json:"unchanged"`
	Success       bool   `json:"success"`
	Message       string `json:"message"`
}

// SIKSyncResult represents the result of SIK pegawai synchronization.
type SIKSyncResult struct {
	TotalPegawai   int64            `json:"total_pegawai"`
	TotalInserted  int64            `json:"total_inserted"`
	TotalUpdated   int64            `json:"total_updated"`
	TotalUnchanged int64            `json:"total_unchanged"`
	TotalFailed    int64            `json:"total_failed"`
	Source         string           `json:"source"`
	SyncedAt       time.Time        `json:"synced_at"`
	Message        string           `json:"message"`
	Units          []UnitSyncResult `json:"units,omitempty"`
	HistoryID      string           `json:"history_id,omitempty"`
}

// InstansiSyncResult represents the result of SIK instansi (satuan kerja & unit kerja) synchronization.
type InstansiSyncResult struct {
	TotalSatuanKerja int64     `json:"total_satuan_kerja"`
	TotalUnitKerja   int64     `json:"total_unit_kerja"`
	Inserted         int64     `json:"inserted"`
	Updated          int64     `json:"updated"`
	Source           string    `json:"source"`
	SyncedAt         time.Time `json:"synced_at"`
	Message          string    `json:"message"`
	HistoryID        string    `json:"history_id,omitempty"`
}

// SIKPegawaiLookupRequest holds criteria to search live employee records directly from SIK SOAP.
type SIKPegawaiLookupRequest struct {
	NIP       string `json:"nip,omitempty"`
	Nama      string `json:"nama,omitempty"`
	UnitKerja string `json:"unit_kerja,omitempty"`
}

// SIKPegawaiLookupItem represents a candidate employee returned from live SIK search.
type SIKPegawaiLookupItem struct {
	Pegawai       SIKPegawaiRecord `json:"pegawai"`
	AlreadyExists bool             `json:"already_exists"`
}

// SIKPegawaiLookupResult wraps candidate employees returned from SIK lookup.
type SIKPegawaiLookupResult struct {
	Items         []SIKPegawaiLookupItem `json:"items"`
	Total         int                    `json:"total"`
	Source        string                 `json:"source"`
	SearchedScope string                 `json:"searched_scope"`
	Hint          string                 `json:"hint,omitempty"`
}

// SIKIndividualSyncRequest holds target employee NIP(s) to sync from SIK.
type SIKIndividualSyncRequest struct {
	NIP         string   `json:"nip,omitempty"`
	NIPs        []string `json:"nips,omitempty"`
	TriggeredBy string   `json:"triggered_by,omitempty"`
}

// SIKIndividualSyncResult represents the result of syncing specific employees from SIK.
type SIKIndividualSyncResult struct {
	TotalSynced    int       `json:"total_synced"`
	TotalInserted  int       `json:"total_inserted"`
	TotalUpdated   int       `json:"total_updated"`
	TotalUnchanged int       `json:"total_unchanged"`
	TotalFailed    int       `json:"total_failed"`
	Source         string    `json:"source"`
	SyncedAt       time.Time `json:"synced_at"`
	Message        string    `json:"message"`
	HistoryID      string    `json:"history_id,omitempty"`
}

// SIKRepository defines data access contracts for SIK instansi & pegawai synchronization.
type SIKRepository interface {
	ListSatuanKerja(ctx context.Context, query string) ([]RefSatuanKerja, error)
	ListUnitKerja(ctx context.Context, satkerID, query string) ([]RefUnitKerja, error)
	ListSubUnitKerja(ctx context.Context, satkerID, unitID, query string) ([]RefSubUnitKerja, error)
	FindUnitKerja(ctx context.Context, identifier string) (*RefUnitKerja, error)
	UpsertUnitKerja(ctx context.Context, unit *RefUnitKerja) (action string, err error)
	UpsertSubUnitKerja(ctx context.Context, sub *RefSubUnitKerja) error
	UpsertPegawaiFromSIK(ctx context.Context, rec *SIKPegawaiRecord) (action string, changedField string, oldVal string, newVal string, err error)
	AssignDefaultAtasanByNIP(ctx context.Context, pegawaiNIP, atasanNIP string) error
	ExistsPegawaiByNIP(ctx context.Context, nip string) bool
	CountPegawai(ctx context.Context) (int64, error)
	CountSatuanKerja(ctx context.Context) (int64, error)
	CountUnitKerja(ctx context.Context) (int64, error)
	RecordSyncHistory(ctx context.Context, syncType, status, triggeredBy, source, message string, fetched, inserted, updated, failed int, durationMs int64, changesJSON string) (string, error)
}

// SIKAtasanCandidate represents a structural supervisor candidate fetched live from SIK.
type SIKAtasanCandidate struct {
	NIP             string `json:"nip"`
	Nama            string `json:"nama"`
	Jabatan         string `json:"jabatan"`
	Eselon          string `json:"eselon"`
	UnitKerja       string `json:"unit_kerja"`
	SubUnitKerja    string `json:"sub_unit_kerja,omitempty"`
	IsSameSubkantor bool   `json:"is_same_subkantor"`
	DisplayLabel    string `json:"display_label"`
}

// SIKAtasanCheckResult wraps live supervisor lookup results from SIK.
type SIKAtasanCheckResult struct {
	PegawaiNIP   string               `json:"pegawai_nip"`
	PegawaiNama  string               `json:"pegawai_nama"`
	UnitKerja    string               `json:"unit_kerja"`
	SubUnitKerja string               `json:"sub_unit_kerja,omitempty"`
	Candidates   []SIKAtasanCandidate `json:"candidates"`
	Source       string               `json:"source"`
}

// SIKUsecase defines business logic contracts for SIK module.
type SIKUsecase interface {
	ListSatuanKerja(ctx context.Context, query string) ([]RefSatuanKerja, error)
	ListUnitKerja(ctx context.Context, satkerID, query string) ([]RefUnitKerja, error)
	ListSubUnitKerja(ctx context.Context, satkerID, unitID, query string) ([]RefSubUnitKerja, error)
	SyncInstansi(ctx context.Context, triggeredBy string) (*InstansiSyncResult, error)
	SyncPegawai(ctx context.Context, req SIKSyncRequest) (*SIKSyncResult, error)
	LookupPegawaiSIK(ctx context.Context, req SIKPegawaiLookupRequest) (*SIKPegawaiLookupResult, error)
	SyncPegawaiIndividual(ctx context.Context, req SIKIndividualSyncRequest) (*SIKIndividualSyncResult, error)
	CheckAtasanSIK(ctx context.Context, nip string) (*SIKAtasanCheckResult, error)
}
