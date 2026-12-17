package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	pegawaidomain "github.com/kalanara/evaluasi360-backend/internal/modules/pegawai/domain"
	"github.com/kalanara/evaluasi360-backend/internal/modules/sik/domain"
	userdomain "github.com/kalanara/evaluasi360-backend/internal/modules/user/domain"
	"github.com/kalanara/evaluasi360-backend/internal/platform/security"
)

type GormSIKRepository struct {
	db *gorm.DB
}

func NewGormSIKRepository(db *gorm.DB) *GormSIKRepository {
	_ = db.AutoMigrate(&domain.RefSatuanKerja{})
	_ = db.AutoMigrate(&domain.RefUnitKerja{})
	_ = db.AutoMigrate(&domain.RefSubUnitKerja{})
	_ = db.AutoMigrate(&pegawaidomain.SIKSyncHistoryItem{})
	repo := &GormSIKRepository{db: db}
	repo.seedDefaultSatkerIfEmpty()
	return repo
}

func (r *GormSIKRepository) seedDefaultSatkerIfEmpty() {
	var count int64
	r.db.Model(&domain.RefSatuanKerja{}).Count(&count)
	if count > 0 {
		return
	}

	satkers := []domain.RefSatuanKerja{
		{ID: "setjen", Kode: "001", Nama: "Sekretariat Jenderal", Singkatan: "SETJEN", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "itjen", Kode: "002", Nama: "Inspektorat Jenderal", Singkatan: "ITJEN", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "hubdat", Kode: "003", Nama: "Ditjen Perhubungan Darat", Singkatan: "DITJEN HUBDAT", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "hubla", Kode: "004", Nama: "Ditjen Perhubungan Laut", Singkatan: "DITJEN HUBLA", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "hubud", Kode: "005", Nama: "Ditjen Perhubungan Udara", Singkatan: "DITJEN HUBUD", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "djka", Kode: "006", Nama: "Ditjen Perkeretaapian", Singkatan: "DJKA", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "bkt", Kode: "007", Nama: "Badan Kebijakan Transportasi", Singkatan: "BKT", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "bpsdm", Kode: "008", Nama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Singkatan: "BPSDM", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "bptj", Kode: "009", Nama: "Badan Pengelola Transportasi Jabodetabek", Singkatan: "BPTJ", InstansiInduk: "Kementerian Perhubungan"},
		{ID: "djitm", Kode: "018", Nama: "Ditjen Integrasi Transportasi dan Multimoda", Singkatan: "DJITM", InstansiInduk: "Kementerian Perhubungan"},
	}

	for _, s := range satkers {
		_ = r.db.Clauses(clause.OnConflict{DoNothing: true}).Create(&s).Error
	}

	units := []domain.RefUnitKerja{
		{ID: "008001000000000", Kode: "008001000000000", Nama: "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan", SatuanKerjaID: "bpsdm", SatuanKerjaNama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Eselon: "Eselon II"},
		{ID: "008002000000000", Kode: "008002000000000", Nama: "Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat", SatuanKerjaID: "bpsdm", SatuanKerjaNama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Eselon: "Eselon II"},
		{ID: "008003000000000", Kode: "008003000000000", Nama: "Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut", SatuanKerjaID: "bpsdm", SatuanKerjaNama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Eselon: "Eselon II"},
		{ID: "008004000000000", Kode: "008004000000000", Nama: "Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara", SatuanKerjaID: "bpsdm", SatuanKerjaNama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Eselon: "Eselon II"},
		{ID: "008006000000000", Kode: "008006000000000", Nama: "Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan", SatuanKerjaID: "bpsdm", SatuanKerjaNama: "Badan Pengembangan Sumber Daya Manusia Perhubungan", Eselon: "Eselon II"},
	}
	for _, u := range units {
		_ = r.db.Clauses(clause.OnConflict{DoNothing: true}).Create(&u).Error
	}
}

func (r *GormSIKRepository) ListSatuanKerja(ctx context.Context, query string) ([]domain.RefSatuanKerja, error) {
	dbQ := r.db.WithContext(ctx).Model(&domain.RefSatuanKerja{})
	if q := strings.TrimSpace(query); q != "" {
		like := "%" + q + "%"
		dbQ = dbQ.Where("kode ILIKE ? OR nama ILIKE ? OR singkatan ILIKE ?", like, like, like)
	}

	var list []domain.RefSatuanKerja
	if err := dbQ.Order("kode ASC, nama ASC").Find(&list).Error; err != nil {
		return nil, err
	}

	type unitCount struct {
		SatuanKerjaID string
		Total         int64
	}
	var uCounts []unitCount
	r.db.WithContext(ctx).Table("ref_unit_kerja").Select("satuan_kerja_id, COUNT(*) as total").Group("satuan_kerja_id").Scan(&uCounts)
	uMap := make(map[string]int64, len(uCounts))
	for _, uc := range uCounts {
		uMap[uc.SatuanKerjaID] = uc.Total
	}

	for i := range list {
		list[i].TotalUnit = uMap[list[i].ID]
	}

	return list, nil
}

func (r *GormSIKRepository) ListUnitKerja(ctx context.Context, satkerID, query string) ([]domain.RefUnitKerja, error) {
	dbQ := r.db.WithContext(ctx).Model(&domain.RefUnitKerja{})
	if s := strings.TrimSpace(satkerID); s != "" && s != "all" {
		dbQ = dbQ.Where("satuan_kerja_id = ? OR satuan_kerja_nama ILIKE ?", s, "%"+s+"%")
	}
	if q := strings.TrimSpace(query); q != "" {
		like := "%" + q + "%"
		dbQ = dbQ.Where("kode ILIKE ? OR nama ILIKE ? OR satuan_kerja_nama ILIKE ? OR lokasi ILIKE ?", like, like, like, like)
	}

	var list []domain.RefUnitKerja
	if err := dbQ.Order("kode ASC, nama ASC").Find(&list).Error; err != nil {
		return nil, err
	}

	type pegCount struct {
		UnitKerja string
		Total     int64
	}
	var pCounts []pegCount
	r.db.WithContext(ctx).Table("users").Where("deleted_at IS NULL").Select("unit_kerja, COUNT(*) as total").Group("unit_kerja").Scan(&pCounts)
	pMap := make(map[string]int64, len(pCounts))
	for _, pc := range pCounts {
		pMap[strings.ToLower(strings.TrimSpace(pc.UnitKerja))] = pc.Total
	}

	for i := range list {
		list[i].TotalPegawai = pMap[strings.ToLower(strings.TrimSpace(list[i].Nama))]
	}

	type subCount struct {
		UnitKerjaID string
		Total       int64
	}
	var sCounts []subCount
	r.db.WithContext(ctx).Table("ref_sub_unit_kerja").Select("unit_kerja_id, COUNT(*) as total").Group("unit_kerja_id").Scan(&sCounts)
	sMap := make(map[string]int64, len(sCounts))
	for _, sc := range sCounts {
		sMap[sc.UnitKerjaID] = sc.Total
	}
	for i := range list {
		list[i].TotalSubUnit = sMap[list[i].ID]
	}

	return list, nil
}

func (r *GormSIKRepository) ListSubUnitKerja(ctx context.Context, satkerID, unitID, query string) ([]domain.RefSubUnitKerja, error) {
	dbQ := r.db.WithContext(ctx).Model(&domain.RefSubUnitKerja{})
	if s := strings.TrimSpace(satkerID); s != "" && s != "all" {
		dbQ = dbQ.Where("satuan_kerja_id = ? OR satuan_kerja_nama ILIKE ?", s, "%"+s+"%")
	}
	if u := strings.TrimSpace(unitID); u != "" && u != "all" {
		dbQ = dbQ.Where("unit_kerja_id = ? OR unit_kerja_nama ILIKE ?", u, "%"+u+"%")
	}
	if q := strings.TrimSpace(query); q != "" {
		like := "%" + q + "%"
		dbQ = dbQ.Where("kode ILIKE ? OR nama ILIKE ? OR unit_kerja_nama ILIKE ? OR satuan_kerja_nama ILIKE ?", like, like, like, like)
	}

	var list []domain.RefSubUnitKerja
	if err := dbQ.Order("kode ASC, nama ASC").Find(&list).Error; err != nil {
		return nil, err
	}
	return list, nil
}

func (r *GormSIKRepository) UpsertSubUnitKerja(ctx context.Context, sub *domain.RefSubUnitKerja) error {
	if strings.TrimSpace(sub.Kode) == "" || strings.TrimSpace(sub.Nama) == "" {
		return nil
	}
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "id"}},
		DoUpdates: clause.AssignmentColumns([]string{"kode", "nama", "unit_kerja_id", "unit_kerja_nama", "satuan_kerja_id", "satuan_kerja_nama", "updated_at"}),
	}).Create(sub).Error
}

func (r *GormSIKRepository) FindUnitKerja(ctx context.Context, identifier string) (*domain.RefUnitKerja, error) {
	clean := strings.TrimSpace(identifier)
	if clean == "" {
		return nil, gorm.ErrRecordNotFound
	}
	var unit domain.RefUnitKerja
	err := r.db.WithContext(ctx).
		Where("id = ? OR kode = ? OR LOWER(nama) = LOWER(?)", clean, clean, clean).
		First(&unit).Error
	if err != nil {
		return nil, err
	}
	return &unit, nil
}

func (r *GormSIKRepository) UpsertUnitKerja(ctx context.Context, unit *domain.RefUnitKerja) (string, error) {
	var existing domain.RefUnitKerja
	err := r.db.WithContext(ctx).
		Where("kode = ? OR id = ? OR LOWER(nama) = LOWER(?)", unit.Kode, unit.ID, unit.Nama).
		First(&existing).Error

	if err == nil && existing.ID != "" {
		updates := map[string]interface{}{
			"kode":              unit.Kode,
			"nama":              unit.Nama,
			"satuan_kerja_id":   unit.SatuanKerjaID,
			"satuan_kerja_nama": unit.SatuanKerjaNama,
			"eselon":            unit.Eselon,
			"lokasi":            unit.Lokasi,
			"alamat":            unit.Alamat,
			"updated_at":        time.Now(),
		}
		if err := r.db.WithContext(ctx).Model(&domain.RefUnitKerja{}).Where("id = ?", existing.ID).Updates(updates).Error; err != nil {
			return "", err
		}
		return "UPDATE", nil
	}

	if err := r.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "id"}},
		DoUpdates: clause.AssignmentColumns([]string{"kode", "nama", "satuan_kerja_id", "satuan_kerja_nama", "eselon", "lokasi", "alamat", "updated_at"}),
	}).Create(unit).Error; err != nil {
		return "", err
	}
	return "INSERT", nil
}

func (r *GormSIKRepository) ExistsPegawaiByNIP(ctx context.Context, nip string) bool {
	var count int64
	r.db.WithContext(ctx).Model(&userdomain.User{}).Where("nip = ? AND deleted_at IS NULL", strings.TrimSpace(nip)).Count(&count)
	return count > 0
}

func (r *GormSIKRepository) UpsertPegawaiFromSIK(ctx context.Context, rec *domain.SIKPegawaiRecord) (string, string, string, string, error) {
	nip := strings.TrimSpace(rec.NIP)
	if nip == "" {
		return "", "", "", "", errors.New("nip is empty")
	}

	email := strings.TrimSpace(rec.Email)
	if email == "" || !strings.Contains(email, "@") {
		email = fmt.Sprintf("%s@dephub.go.id", nip)
	}

	var existing userdomain.User
	err := r.db.WithContext(ctx).Unscoped().Where("nip = ?", nip).First(&existing).Error
	if err == nil && existing.ID != uuid.Nil {
		// Compare key fields for change audit
		var changedField, oldVal, newVal string
		updates := map[string]interface{}{
			"deleted_at": nil,
			"is_active":  true,
		}
		changed := false

		if rec.Nama != "" && existing.FullName != rec.Nama {
			changedField, oldVal, newVal = "full_name", existing.FullName, rec.Nama
			updates["full_name"] = rec.Nama
			changed = true
		}
		if rec.Jabatan != "" && existing.Jabatan != rec.Jabatan {
			changedField, oldVal, newVal = "jabatan", existing.Jabatan, rec.Jabatan
			updates["jabatan"] = rec.Jabatan
			changed = true
		}
		if rec.SatuanKerja != "" && existing.SatuanKerja != rec.SatuanKerja {
			updates["satuan_kerja"] = rec.SatuanKerja
			changed = true
		}
		if rec.UnitKerja != "" && existing.UnitKerja != rec.UnitKerja {
			changedField, oldVal, newVal = "unit_kerja", existing.UnitKerja, rec.UnitKerja
			updates["unit_kerja"] = rec.UnitKerja
			changed = true
		}
		if rec.SubUnitKerja != "" && existing.SubUnitKerja != rec.SubUnitKerja {
			updates["sub_unit_kerja"] = rec.SubUnitKerja
			changed = true
		}
		if rec.Phone != "" && existing.Phone != rec.Phone {
			updates["phone"] = rec.Phone
			changed = true
		}
		if rec.AvatarURL != "" && existing.AvatarURL != rec.AvatarURL {
			updates["avatar_url"] = rec.AvatarURL
			changed = true
		}

		if !changed && existing.DeletedAt == nil {
			return "UNCHANGED", "", "", "", nil
		}

		updates["updated_at"] = time.Now()
		if err := r.db.WithContext(ctx).Unscoped().Model(&userdomain.User{}).Where("id = ?", existing.ID).Updates(updates).Error; err != nil {
			return "", "", "", "", err
		}
		return "UPDATE", changedField, oldVal, newVal, nil
	}

	// Ensure email uniqueness before insert
	var emailCount int64
	r.db.WithContext(ctx).Unscoped().Model(&userdomain.User{}).Where("email = ?", email).Count(&emailCount)
	if emailCount > 0 {
		email = fmt.Sprintf("%s@dephub.go.id", nip)
	}

	hasher := security.NewBcryptHasher()
	hashedPwd, err := hasher.HashPassword(nip)
	if err != nil {
		return "", "", "", "", err
	}

	newUser := &userdomain.User{
		ID:           uuid.New(),
		NIP:          nip,
		Email:        email,
		PasswordHash: hashedPwd,
		FullName:     rec.Nama,
		Role:         userdomain.RolePegawai,
		Jabatan:      rec.Jabatan,
		SatuanKerja:  rec.SatuanKerja,
		UnitKerja:    rec.UnitKerja,
		SubUnitKerja: rec.SubUnitKerja,
		Phone:        rec.Phone,
		AvatarURL:    rec.AvatarURL,
		IsActive:     true,
	}

	if err := r.db.WithContext(ctx).Create(newUser).Error; err != nil {
		return "", "", "", "", err
	}
	return "INSERT", "pegawai", "-", fmt.Sprintf("%s (%s)", rec.Nama, rec.UnitKerja), nil
}

// AssignDefaultAtasanByNIP sets an ATASAN relation in pegawai_relasis if the employee does not already have one.
func (r *GormSIKRepository) AssignDefaultAtasanByNIP(ctx context.Context, pegawaiNIP, atasanNIP string) error {
	pNIP := strings.TrimSpace(pegawaiNIP)
	aNIP := strings.TrimSpace(atasanNIP)
	if pNIP == "" || aNIP == "" || pNIP == aNIP {
		return nil
	}

	var emp, boss userdomain.User
	if err := r.db.WithContext(ctx).Select("id").Where("nip = ? AND deleted_at IS NULL", pNIP).First(&emp).Error; err != nil {
		return nil
	}
	if err := r.db.WithContext(ctx).Select("id").Where("nip = ? AND deleted_at IS NULL", aNIP).First(&boss).Error; err != nil {
		return nil
	}

	var existingCount int64
	r.db.WithContext(ctx).Model(&pegawaidomain.PegawaiRelasi{}).
		Where("pegawai_id = ? AND relasi_type = ?", emp.ID, pegawaidomain.RelasiAtasan).
		Count(&existingCount)
	if existingCount > 0 {
		return nil
	}

	rel := pegawaidomain.PegawaiRelasi{
		ID:              uuid.New(),
		PegawaiID:       emp.ID,
		TargetPegawaiID: boss.ID,
		RelasiType:      pegawaidomain.RelasiAtasan,
	}
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{DoNothing: true}).Create(&rel).Error
}

func (r *GormSIKRepository) CountPegawai(ctx context.Context) (int64, error) {
	var total int64
	err := r.db.WithContext(ctx).Model(&userdomain.User{}).Where("deleted_at IS NULL").Count(&total).Error
	return total, err
}

func (r *GormSIKRepository) CountSatuanKerja(ctx context.Context) (int64, error) {
	var total int64
	err := r.db.WithContext(ctx).Model(&domain.RefSatuanKerja{}).Count(&total).Error
	return total, err
}

func (r *GormSIKRepository) CountUnitKerja(ctx context.Context) (int64, error) {
	var total int64
	err := r.db.WithContext(ctx).Model(&domain.RefUnitKerja{}).Count(&total).Error
	return total, err
}

func (r *GormSIKRepository) RecordSyncHistory(
	ctx context.Context,
	syncType, status, triggeredBy, source, message string,
	fetched, inserted, updated, failed int,
	durationMs int64,
	changesJSON string,
) (string, error) {
	now := time.Now()
	if strings.TrimSpace(triggeredBy) == "" {
		triggeredBy = "Administrator Evaluasi 360"
	}
	id := fmt.Sprintf("sync-%s-%03d", now.Format("20060102-150405"), now.Nanosecond()/1000000)
	item := pegawaidomain.SIKSyncHistoryItem{
		ID:              id,
		SyncType:        syncType,
		Status:          status,
		TriggeredByName: triggeredBy,
		Source:          source,
		TotalFetched:    fetched,
		TotalInserted:   inserted,
		TotalUpdated:    updated,
		TotalFailed:     failed,
		DurationMs:      durationMs,
		Message:         message,
		ChangesLogJSON:  changesJSON,
		CreatedAt:       now,
	}
	if err := r.db.WithContext(ctx).Create(&item).Error; err != nil {
		return "", err
	}
	return id, nil
}
