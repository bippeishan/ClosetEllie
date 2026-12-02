package api

import (
	"net/http"
	"net/mail"
	"strings"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func (s *Server) requirePlatformAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !currentUser(r).IsPlatformAdmin {
			writeError(w, http.StatusForbidden, "只有平台管理员可以访问这里")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) getPlatformSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := s.store.GetPlatformSettings(r.Context())
	if err != nil {
		handleStoreError(w, err)
		return
	}
	settings.SMTPPassword = ""
	writeJSON(w, http.StatusOK, settings)
}

func (s *Server) updatePlatformSettings(w http.ResponseWriter, r *http.Request) {
	var in models.PlatformSettingsInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.SMTPHost = trim(in.SMTPHost)
	in.SMTPUsername = trim(in.SMTPUsername)
	in.FromEmail = strings.ToLower(trim(in.FromEmail))
	in.FromName = trim(in.FromName)
	if in.SMTPPort == 0 {
		in.SMTPPort = 587
	}
	if in.SMTPHost == "" {
		badRequest(w, "请填写 SMTP 服务器地址")
		return
	}
	if in.SMTPPort < 1 || in.SMTPPort > 65535 {
		badRequest(w, "SMTP 端口不正确")
		return
	}
	if _, err := mail.ParseAddress(in.FromEmail); err != nil || !strings.Contains(in.FromEmail, "@") {
		badRequest(w, "请填写正确的发件邮箱")
		return
	}
	if in.FromName == "" {
		in.FromName = "衣橱小象"
	}
	settings, err := s.store.SavePlatformSettings(r.Context(), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	settings.SMTPPassword = ""
	writeJSON(w, http.StatusOK, settings)
}
