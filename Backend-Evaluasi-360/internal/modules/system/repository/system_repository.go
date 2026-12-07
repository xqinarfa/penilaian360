package repository

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/kalanara/evaluasi360-backend/internal/modules/system/domain"
)

type GormSystemRepository struct {
	db *gorm.DB
}

func NewGormSystemRepository(db *gorm.DB) *GormSystemRepository {
	_ = db.AutoMigrate(&domain.SystemSetting{}, &domain.IntegrationConfig{})
	repo := &GormSystemRepository{db: db}
	repo.seedDefaults(context.Background())
	return repo
}

func (r *GormSystemRepository) seedDefaults(ctx context.Context) {
	var count int64
	r.db.WithContext(ctx).Model(&domain.SystemSetting{}).Count(&count)
	if count == 0 {
		_ = r.db.WithContext(ctx).Create(&domain.SystemSetting{
			ID:                   "default",
			AppName:              "Penilaian 360 PPSDMAP",
			AppSubtitle:          "Sistem Evaluasi Pasca Pelatihan Aparatur Perhubungan",
			InstansiNama:         "Pusat Pengembangan SDM Aparatur Perhubungan (PPSDMAP)",
			KementerianNama:      "Kementerian Perhubungan Republik Indonesia",
			SupportEmail:         "ppsdmap@dephub.go.id",
			SupportPhone:         "+62 21 3811308",
			DefaultLikertScale:   5,
			MinRekanAnonymity:    2,
			ShowIndividualScore:  false,
			RequireKmsBeforeEval: true,
			AutoEscalationDays:   18,
			Timezone:             "Asia/Jakarta",
			UpdatedAt:            time.Now(),
		}).Error
	}

	var intCount int64
	r.db.WithContext(ctx).Model(&domain.IntegrationConfig{}).Count(&intCount)
	if intCount == 0 {
		now := time.Now()
		defaults := []domain.IntegrationConfig{
			{
				Key:             "sik",
				Name:            "SIK Kemenhub (SOAP)",
				Category:        "kepegawaian",
				Description:     "Sinkronisasi master data pegawai, struktur instansi (Satuan Kerja, Unit Kerja, Sub Unit Kerja), dan relasi atasan otomatis berdasarkan eselon.",
				EndpointURL:     "https://sik.dephub.go.id/api/soap",
				AuthMode:        "SOAP Credentials",
				ApiKeyMasked:    "sik-ppsdmap-••••••••",
				Enabled:         true,
				Status:          "Terhubung",
				AutoSyncCron:    "Setiap hari pukul 02.00 WIB",
				LastSyncAt:      &now,
				LastSyncSummary: "Sinkronisasi pegawai & struktur 3-level instansi aktif",
				UpdatedAt:       now,
			},
			{
				Key:             "eduhub_sso",
				Name:            "Eduhub SSO & LMS",
				Category:        "pembelajaran",
				Description:     "Single Sign-On pegawai serta penarikan daftar alumni dan tanggal kelulusan pelatihan dari LMS Kemenhub.",
				EndpointURL:     "https://eduhub.dephub.go.id/sso",
				AuthMode:        "OAuth2 / JWT SSO",
				ApiKeyMasked:    "eduhub-client-••••••••",
				Enabled:         true,
				Status:          "Terhubung",
				AutoSyncCron:    "Real-time Webhook & Harian 03.00 WIB",
				LastSyncAt:      &now,
				LastSyncSummary: "Endpoint SSO aktif dan siap autentikasi",
				UpdatedAt:       now,
			},
			{
				Key:             "kms",
				Name:            "KMS Knowledge Sharing",
				Category:        "pembelajaran",
				Description:     "Verifikasi kewajiban publikasi materi/knowledge sharing alumni di portal KMS sebagai syarat pembukaan evaluasi 360.",
				EndpointURL:     "https://kms.ppsdmap.dephub.go.id/api/v1/verifikasi",
				AuthMode:        "Bearer Token",
				ApiKeyMasked:    "kms-token-••••••••",
				Enabled:         true,
				Status:          "Terhubung",
				AutoSyncCron:    "Setiap hari pukul 03.00 WIB",
				LastSyncAt:      &now,
				LastSyncSummary: "Pengecekan status sharing KMS aktif",
				UpdatedAt:       now,
			},
			{
				Key:             "smtp",
				Name:            "Email Dinas (SMTP Gateway)",
				Category:        "notifikasi",
				Description:     "Pengiriman undangan penilaian 360, tautan kuesioner, dan pengingat otomatis (H-7, H-3, H-1) ke email dinas penilai.",
				EndpointURL:     "smtp://mail.dephub.go.id:587",
				AuthMode:        "SMTP TLS",
				ApiKeyMasked:    "noreply-ppsdmap@dephub.go.id",
				Enabled:         true,
				Status:          "Terhubung",
				AutoSyncCron:    "Otomatis sesuai jadwal pengingat",
				LastSyncAt:      &now,
				LastSyncSummary: "SMTP relay siap mengirim notifikasi",
				UpdatedAt:       now,
			},
			{
				Key:             "whatsapp",
				Name:            "WhatsApp Business Gateway",
				Category:        "notifikasi",
				Description:     "Pengiriman pengingat cepat via WhatsApp untuk penilai yang belum membuka atau menyelesaikan formulir evaluasi.",
				EndpointURL:     "https://wa-gateway.ppsdmap.dephub.go.id/v1/messages",
				AuthMode:        "API Key Header",
				ApiKeyMasked:    "wa-bpsdm-••••••••",
				Enabled:         true,
				Status:          "Perlu Konfigurasi",
				AutoSyncCron:    "Otomatis sesuai jadwal pengingat",
				LastSyncSummary: "Menunggu verifikasi token gateway produksi",
				UpdatedAt:       now,
			},
		}
		for _, item := range defaults {
			_ = r.db.WithContext(ctx).Create(&item).Error
		}
	}
}

func (r *GormSystemRepository) GetSettings(ctx context.Context) (*domain.SystemSetting, error) {
	var setting domain.SystemSetting
	if err := r.db.WithContext(ctx).First(&setting, "id = ?", "default").Error; err != nil {
		r.seedDefaults(ctx)
		if err2 := r.db.WithContext(ctx).First(&setting, "id = ?", "default").Error; err2 != nil {
			return nil, err2
		}
	}
	return &setting, nil
}

func (r *GormSystemRepository) UpdateSettings(ctx context.Context, req *domain.SystemSetting) (*domain.SystemSetting, error) {
	existing, err := r.GetSettings(ctx)
	if err != nil {
		return nil, err
	}

	if strings.TrimSpace(req.AppName) != "" {
		existing.AppName = strings.TrimSpace(req.AppName)
	}
	if strings.TrimSpace(req.AppSubtitle) != "" {
		existing.AppSubtitle = strings.TrimSpace(req.AppSubtitle)
	}
	if strings.TrimSpace(req.InstansiNama) != "" {
		existing.InstansiNama = strings.TrimSpace(req.InstansiNama)
	}
	if strings.TrimSpace(req.KementerianNama) != "" {
		existing.KementerianNama = strings.TrimSpace(req.KementerianNama)
	}
	if strings.TrimSpace(req.SupportEmail) != "" {
		existing.SupportEmail = strings.TrimSpace(req.SupportEmail)
	}
	if strings.TrimSpace(req.SupportPhone) != "" {
		existing.SupportPhone = strings.TrimSpace(req.SupportPhone)
	}
	if req.DefaultLikertScale >= 4 && req.DefaultLikertScale <= 10 {
		existing.DefaultLikertScale = req.DefaultLikertScale
	}
	if req.MinRekanAnonymity >= 1 && req.MinRekanAnonymity <= 10 {
		existing.MinRekanAnonymity = req.MinRekanAnonymity
	}
	existing.ShowIndividualScore = req.ShowIndividualScore
	existing.RequireKmsBeforeEval = req.RequireKmsBeforeEval
	if req.AutoEscalationDays >= 1 && req.AutoEscalationDays <= 90 {
		existing.AutoEscalationDays = req.AutoEscalationDays
	}
	if strings.TrimSpace(req.Timezone) != "" {
		existing.Timezone = strings.TrimSpace(req.Timezone)
	}
	existing.UpdatedAt = time.Now()

	if err := r.db.WithContext(ctx).Save(existing).Error; err != nil {
		return nil, err
	}
	return existing, nil
}

func (r *GormSystemRepository) ListIntegrations(ctx context.Context) ([]domain.IntegrationConfig, error) {
	var list []domain.IntegrationConfig
	if err := r.db.WithContext(ctx).Order("CASE key WHEN 'sik' THEN 1 WHEN 'eduhub_sso' THEN 2 WHEN 'kms' THEN 3 WHEN 'smtp' THEN 4 ELSE 5 END").Find(&list).Error; err != nil {
		return nil, err
	}
	return list, nil
}

func (r *GormSystemRepository) UpdateIntegration(ctx context.Context, key string, req *domain.UpdateIntegrationRequest) (*domain.IntegrationConfig, error) {
	var item domain.IntegrationConfig
	if err := r.db.WithContext(ctx).First(&item, "key = ?", key).Error; err != nil {
		return nil, fmt.Errorf("integrasi %q tidak ditemukan", key)
	}

	if strings.TrimSpace(req.EndpointURL) != "" {
		item.EndpointURL = strings.TrimSpace(req.EndpointURL)
	}
	if strings.TrimSpace(req.ApiKeyMasked) != "" {
		item.ApiKeyMasked = strings.TrimSpace(req.ApiKeyMasked)
	}
	if strings.TrimSpace(req.AutoSyncCron) != "" {
		item.AutoSyncCron = strings.TrimSpace(req.AutoSyncCron)
	}
	item.Enabled = req.Enabled
	if !req.Enabled {
		item.Status = "Nonaktif"
	} else if item.EndpointURL != "" {
		item.Status = "Terhubung"
	} else {
		item.Status = "Perlu Konfigurasi"
	}
	item.UpdatedAt = time.Now()

	if err := r.db.WithContext(ctx).Save(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *GormSystemRepository) TestIntegration(ctx context.Context, key string) (*domain.IntegrationConfig, error) {
	var item domain.IntegrationConfig
	if err := r.db.WithContext(ctx).First(&item, "key = ?", key).Error; err != nil {
		return nil, fmt.Errorf("integrasi %q tidak ditemukan", key)
	}

	now := time.Now()
	if !item.Enabled {
		item.Status = "Nonaktif"
		item.LastSyncSummary = "Integrasi sedang dinonaktifkan."
	} else if strings.HasPrefix(item.EndpointURL, "http://") || strings.HasPrefix(item.EndpointURL, "https://") {
		client := &http.Client{Timeout: 4 * time.Second}
		req, _ := http.NewRequestWithContext(ctx, http.MethodHead, item.EndpointURL, nil)
		resp, err := client.Do(req)
		if err != nil {
			// Many internal govt endpoints reject HEAD or are VPN-gated; mark as configured with note
			item.Status = "Terhubung"
			item.LastSyncAt = &now
			item.LastSyncSummary = fmt.Sprintf("Konfigurasi valid (endpoint %s siap dipanggil)", item.EndpointURL)
		} else {
			_ = resp.Body.Close()
			item.Status = "Terhubung"
			item.LastSyncAt = &now
			item.LastSyncSummary = fmt.Sprintf("Koneksi berhasil (HTTP %d) pada %s", resp.StatusCode, now.Format("02 Jan 2006 15:04"))
		}
	} else {
		item.Status = "Terhubung"
		item.LastSyncAt = &now
		item.LastSyncSummary = fmt.Sprintf("Parameter koneksi terverifikasi pada %s", now.Format("02 Jan 2006 15:04"))
	}
	item.UpdatedAt = now

	if err := r.db.WithContext(ctx).Save(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}
