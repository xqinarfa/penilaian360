package http

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/kalanara/evaluasi360-backend/internal/modules/system/domain"
	"github.com/kalanara/evaluasi360-backend/pkg/response"
)

type SystemHandler struct {
	repo domain.SystemRepository
}

func NewSystemHandler(repo domain.SystemRepository) *SystemHandler {
	return &SystemHandler{repo: repo}
}

func (h *SystemHandler) GetSettings(c *gin.Context) {
	settings, err := h.repo.GetSettings(c.Request.Context())
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memuat pengaturan sistem", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Pengaturan sistem berhasil dimuat", settings)
}

func (h *SystemHandler) UpdateSettings(c *gin.Context) {
	var req domain.SystemSetting
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_PAYLOAD", "Format data pengaturan tidak valid", err.Error())
		return
	}

	updated, err := h.repo.UpdateSettings(c.Request.Context(), &req)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan pengaturan sistem", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Pengaturan sistem berhasil disimpan ke database", updated)
}

func (h *SystemHandler) ListIntegrations(c *gin.Context) {
	items, err := h.repo.ListIntegrations(c.Request.Context())
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memuat daftar integrasi", err.Error())
		return
	}
	response.JSON(c, http.StatusOK, "Daftar integrasi berhasil dimuat", items)
}

func (h *SystemHandler) UpdateIntegration(c *gin.Context) {
	key := c.Param("key")
	var req domain.UpdateIntegrationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_PAYLOAD", "Format data integrasi tidak valid", err.Error())
		return
	}

	updated, err := h.repo.UpdateIntegration(c.Request.Context(), key, &req)
	if err != nil {
		response.Error(c, http.StatusNotFound, "NOT_FOUND", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, "Konfigurasi integrasi berhasil disimpan ke database", updated)
}

func (h *SystemHandler) TestIntegration(c *gin.Context) {
	key := c.Param("key")
	updated, err := h.repo.TestIntegration(c.Request.Context(), key)
	if err != nil {
		response.Error(c, http.StatusNotFound, "NOT_FOUND", err.Error(), nil)
		return
	}
	response.JSON(c, http.StatusOK, "Pengujian koneksi integrasi selesai", updated)
}
