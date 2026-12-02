package api

import (
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/store"
	"golang.org/x/crypto/bcrypt"
)

type forgotPasswordInput struct {
	Email string `json:"email"`
}

type resetPasswordInput struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

func (s *Server) requestPasswordReset(w http.ResponseWriter, r *http.Request) {
	var in forgotPasswordInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Email = strings.ToLower(trim(in.Email))
	message := "如果这个邮箱已经注册，稍后会收到一封找回密码邮件。"
	if in.Email == "" {
		badRequest(w, "请输入邮箱")
		return
	}

	user, _, err := s.store.GetUserByEmail(r.Context(), in.Email)
	if err != nil {
		if store.IsNotFound(err) {
			writeJSON(w, http.StatusOK, map[string]string{"message": message})
			return
		}
		handleStoreError(w, err)
		return
	}

	token, err := newToken()
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.CreatePasswordResetToken(r.Context(), user.ID, hashToken(token), time.Now().Add(30*time.Minute)); err != nil {
		handleStoreError(w, err)
		return
	}
	settings, err := s.store.GetSMTPConfig(r.Context())
	if err != nil {
		slog.Error("load SMTP settings", "error", err)
		writeJSON(w, http.StatusOK, map[string]string{"message": message})
		return
	}
	if err := s.sendPasswordResetEmail(settings, user.Email, user.Name, token); err != nil {
		slog.Error("send password reset email", "error", err, "email", user.Email)
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": message})
}

func (s *Server) resetPassword(w http.ResponseWriter, r *http.Request) {
	var in resetPasswordInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Token = strings.TrimSpace(in.Token)
	if in.Token == "" {
		badRequest(w, "找回密码链接无效")
		return
	}
	if len(in.Password) < 6 {
		badRequest(w, "密码至少需要 6 位")
		return
	}
	passwordHash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.ResetPassword(r.Context(), hashToken(in.Token), string(passwordHash)); err != nil {
		if store.IsNotFound(err) {
			badRequest(w, "找回密码链接已失效，请重新申请")
			return
		}
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "密码已更新，请使用新密码登录。"})
}
