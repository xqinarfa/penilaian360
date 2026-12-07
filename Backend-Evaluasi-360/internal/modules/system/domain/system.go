package domain

import (
	"context"
	"time"
)

type SystemSetting struct {
	ID                   string    `json:"id" gorm:"primaryKey;type:varchar(50)"`
	AppName              string    `json:"appName" gorm:"type:varchar(150);not null"`
	AppSubtitle          string    `json:"appSubtitle" gorm:"type:varchar(255);not null"`
	InstansiNama         string    `json:"instansiNama" gorm:"type:varchar(255);not null"`
	KementerianNama      string    `json:"kementerianNama" gorm:"type:varchar(255);not null"`
	SupportEmail         string    `json:"supportEmail" gorm:"type:varchar(150);not null"`
	SupportPhone         string    `json:"supportPhone" gorm:"type:varchar(60);not null"`
	DefaultLikertScale   int       `json:"defaultLikertScale" gorm:"not null;default:5"`
	MinRekanAnonymity    int       `json:"minRekanAnonymity" gorm:"not null;default:2"`
	ShowIndividualScore  bool      `json:"showIndividualScore" gorm:"not null;default:false"`
	RequireKmsBeforeEval bool      `json:"requireKmsBeforeEval" gorm:"not null;default:true"`
	AutoEscalationDays   int       `json:"autoEscalationDays" gorm:"not null;default:18"`
	Timezone             string    `json:"timezone" gorm:"type:varchar(60);not null;default:'Asia/Jakarta'"`
	UpdatedAt            time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (SystemSetting) TableName() string {
	return "system_settings"
}

type IntegrationConfig struct {
	Key             string     `json:"key" gorm:"primaryKey;type:varchar(50)"`
	Name            string     `json:"name" gorm:"type:varchar(150);not null"`
	Category        string     `json:"category" gorm:"type:varchar(50);not null"` // "kepegawaian", "pembelajaran", "notifikasi"
	Description     string     `json:"description" gorm:"type:text;not null"`
	EndpointURL     string     `json:"endpointUrl" gorm:"type:varchar(500);not null"`
	AuthMode        string     `json:"authMode" gorm:"type:varchar(50);not null;default:'API Key / Token'"`
	ApiKeyMasked    string     `json:"apiKeyMasked" gorm:"type:varchar(255)"`
	Enabled         bool       `json:"enabled" gorm:"not null;default:true"`
	Status          string     `json:"status" gorm:"type:varchar(40);not null;default:'Terhubung'"` // "Terhubung", "Perlu Konfigurasi", "Nonaktif"
	AutoSyncCron    string     `json:"autoSyncCron" gorm:"type:varchar(100)"`
	LastSyncAt      *time.Time `json:"lastSyncAt,omitempty"`
	LastSyncSummary string     `json:"lastSyncSummary" gorm:"type:text"`
	UpdatedAt       time.Time  `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (IntegrationConfig) TableName() string {
	return "integration_configs"
}

type UpdateIntegrationRequest struct {
	EndpointURL  string `json:"endpointUrl"`
	ApiKeyMasked string `json:"apiKeyMasked"`
	Enabled      bool   `json:"enabled"`
	AutoSyncCron string `json:"autoSyncCron"`
}

type SystemRepository interface {
	GetSettings(ctx context.Context) (*SystemSetting, error)
	UpdateSettings(ctx context.Context, req *SystemSetting) (*SystemSetting, error)
	ListIntegrations(ctx context.Context) ([]IntegrationConfig, error)
	UpdateIntegration(ctx context.Context, key string, req *UpdateIntegrationRequest) (*IntegrationConfig, error)
	TestIntegration(ctx context.Context, key string) (*IntegrationConfig, error)
}
