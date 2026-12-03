package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/bippeishan/closetellie/backend/internal/store"
	"github.com/go-chi/chi/v5"
	"golang.org/x/crypto/bcrypt"
)

type contextKey string

const (
	ctxUser     contextKey = "user"
	ctxFamilyID contextKey = "familyID"
	ctxRole     contextKey = "role"
	ctxToken    contextKey = "token"

	sessionCookieName = "closetellie_session"
)

type registerInput struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	Name       string `json:"name"`
	InviteCode string `json:"inviteCode"`
}

type loginInput struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type changePasswordInput struct {
	CurrentPassword string `json:"currentPassword"`
	NewPassword     string `json:"newPassword"`
}

type familyResponse struct {
	Family  models.Family         `json:"family"`
	Members []models.FamilyMember `json:"members"`
	Invites []models.Invite       `json:"invites"`
}

type roleInput struct {
	Role string `json:"role"`
}

func (s *Server) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(sessionCookieName)
		token := ""
		if err == nil {
			token = cookie.Value
		}
		if token == "" {
			authorization := strings.TrimSpace(r.Header.Get("Authorization"))
			if strings.HasPrefix(strings.ToLower(authorization), "bearer ") {
				token = strings.TrimSpace(authorization[7:])
			}
		}
		if token == "" {
			writeError(w, http.StatusUnauthorized, "请先登录")
			return
		}

		user, err := s.store.GetUserBySession(r.Context(), hashToken(token))
		if err != nil {
			writeError(w, http.StatusUnauthorized, "登录已过期，请重新登录")
			return
		}

		familyID, role, err := s.store.GetMembership(r.Context(), user.ID)
		if err != nil {
			writeError(w, http.StatusForbidden, "还没有加入家庭")
			return
		}

		ctx := context.WithValue(r.Context(), ctxUser, user)
		ctx = context.WithValue(ctx, ctxFamilyID, familyID)
		ctx = context.WithValue(ctx, ctxRole, role)
		ctx = context.WithValue(ctx, ctxToken, token)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func currentUser(r *http.Request) models.User {
	user, _ := r.Context().Value(ctxUser).(models.User)
	return user
}

func currentFamilyID(r *http.Request) string {
	familyID, _ := r.Context().Value(ctxFamilyID).(string)
	return familyID
}

func currentRole(r *http.Request) string {
	role, _ := r.Context().Value(ctxRole).(string)
	return role
}

func currentToken(r *http.Request) string {
	token, _ := r.Context().Value(ctxToken).(string)
	return token
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) {
	var in registerInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Email = strings.ToLower(trim(in.Email))
	in.Name = trim(in.Name)
	in.InviteCode = strings.ToUpper(trim(in.InviteCode))

	if _, err := mail.ParseAddress(in.Email); err != nil || !strings.Contains(in.Email, "@") {
		badRequest(w, "请输入正确的邮箱")
		return
	}
	if in.Name == "" {
		badRequest(w, "请填写你的称呼")
		return
	}
	if len([]rune(in.Name)) > 30 {
		badRequest(w, "称呼太长啦")
		return
	}
	if len(in.Password) < 6 {
		badRequest(w, "密码至少需要 6 位")
		return
	}

	if _, _, err := s.store.GetUserByEmail(r.Context(), in.Email); err == nil {
		writeError(w, http.StatusConflict, "这个邮箱已经注册过了")
		return
	} else if !store.IsNotFound(err) {
		handleStoreError(w, err)
		return
	}

	if in.InviteCode != "" {
		invite, err := s.store.GetInviteByCode(r.Context(), in.InviteCode)
		if err != nil {
			if store.IsNotFound(err) {
				badRequest(w, "邀请码无效")
				return
			}
			handleStoreError(w, err)
			return
		}
		if invite.UsedCount >= invite.MaxUses {
			badRequest(w, "邀请码已经用完了")
			return
		}
		if invite.ExpiresAt.Before(time.Now()) {
			badRequest(w, "邀请码已经过期")
			return
		}
	}

	passwordHash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	user, err := s.store.CreateUser(r.Context(), in.Email, in.Name, string(passwordHash))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if s.cfg.PlatformAdminEmail != "" && strings.EqualFold(in.Email, s.cfg.PlatformAdminEmail) {
		if err := s.store.SetPlatformAdminByEmail(r.Context(), in.Email); err != nil {
			handleStoreError(w, err)
			return
		}
		user.IsPlatformAdmin = true
	}

	if err := s.attachNewUser(r.Context(), user, in.InviteCode); err != nil {
		_ = s.store.DeleteUser(r.Context(), user.ID)
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := s.startSession(r.Context(), w, user); err != nil {
		handleStoreError(w, err)
		return
	}
	payload, err := s.authPayload(r.Context(), user)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, payload)
}

func (s *Server) attachNewUser(ctx context.Context, user models.User, inviteCode string) error {
	if inviteCode != "" {
		invite, err := s.store.GetInviteByCode(ctx, inviteCode)
		if err != nil {
			if store.IsNotFound(err) {
				return errors.New("邀请码无效")
			}
			return err
		}
		if invite.UsedCount >= invite.MaxUses {
			return errors.New("邀请码已经用完了")
		}
		if invite.ExpiresAt.Before(time.Now()) {
			return errors.New("邀请码已经过期")
		}
		if err := s.store.AddMember(ctx, invite.FamilyID, user.ID, invite.Role); err != nil {
			return err
		}
		if err := s.store.UseInvite(ctx, invite.ID); err != nil {
			return err
		}
		_ = s.store.SetFamilyCreator(ctx, invite.FamilyID, user.ID)
		return nil
	}

	familyID, available, err := s.store.DefaultFamilyAvailable(ctx)
	if err != nil {
		return err
	}
	if available {
		if err := s.store.AddMember(ctx, familyID, user.ID, "owner"); err != nil {
			return err
		}
		_ = s.store.SetFamilyCreator(ctx, familyID, user.ID)
		return nil
	}

	family, err := s.store.CreateFamily(ctx, user.Name+" 的家", user.ID)
	if err != nil {
		return err
	}
	return s.store.AddMember(ctx, family.ID, user.ID, "owner")
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	var in loginInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Email = strings.ToLower(trim(in.Email))
	user, passwordHash, err := s.store.GetUserByEmail(r.Context(), in.Email)
	if err != nil {
		if store.IsNotFound(err) {
			writeError(w, http.StatusUnauthorized, "邮箱或密码不正确")
			return
		}
		handleStoreError(w, err)
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(in.Password)); err != nil {
		writeError(w, http.StatusUnauthorized, "邮箱或密码不正确")
		return
	}
	if err := s.startSession(r.Context(), w, user); err != nil {
		handleStoreError(w, err)
		return
	}
	payload, err := s.authPayload(r.Context(), user)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, payload)
}

func (s *Server) changePassword(w http.ResponseWriter, r *http.Request) {
	var in changePasswordInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if len(in.NewPassword) < 6 {
		badRequest(w, "新密码至少需要 6 位")
		return
	}
	user, passwordHash, err := s.store.GetUserByEmail(r.Context(), currentUser(r).Email)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(in.CurrentPassword)); err != nil {
		writeError(w, http.StatusUnauthorized, "当前密码不正确")
		return
	}
	newHash, err := bcrypt.GenerateFromPassword([]byte(in.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.ChangePassword(r.Context(), user.ID, string(newHash)); err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "密码已更新，请重新登录"})
}

func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	authorization := strings.TrimSpace(r.Header.Get("Authorization"))
	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		_ = s.store.DeleteSession(r.Context(), hashToken(cookie.Value))
	} else if strings.HasPrefix(strings.ToLower(authorization), "bearer ") {
		_ = s.store.DeleteSession(r.Context(), hashToken(strings.TrimSpace(authorization[7:])))
	}
	s.clearSessionCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) session(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil || strings.TrimSpace(cookie.Value) == "" {
		writeJSON(w, http.StatusOK, map[string]any{"user": nil, "family": nil})
		return
	}
	user, err := s.store.GetUserBySession(r.Context(), hashToken(cookie.Value))
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"user": nil, "family": nil})
		return
	}
	payload, err := s.authPayload(r.Context(), user)
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"user": nil, "family": nil})
		return
	}
	writeJSON(w, http.StatusOK, payload)
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) {
	payload, err := s.authPayload(r.Context(), currentUser(r))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, payload)
}

func (s *Server) authPayload(ctx context.Context, user models.User) (models.AuthPayload, error) {
	familyID, _, err := s.store.GetMembership(ctx, user.ID)
	if err != nil {
		return models.AuthPayload{}, err
	}
	family, err := s.store.GetFamily(ctx, familyID, user.ID)
	if err != nil {
		return models.AuthPayload{}, err
	}
	return models.AuthPayload{User: user, Family: family}, nil
}

func (s *Server) startSession(ctx context.Context, w http.ResponseWriter, user models.User) error {
	token, err := newToken()
	if err != nil {
		return err
	}
	expiresAt := time.Now().Add(time.Duration(s.cfg.SessionTTLHours) * time.Hour)
	if err := s.store.CreateSession(ctx, hashToken(token), user.ID, expiresAt); err != nil {
		return err
	}
	w.Header().Set("X-Session-Token", token)
	s.setSessionCookie(w, token, expiresAt)
	return nil
}

func (s *Server) setSessionCookie(w http.ResponseWriter, token string, expiresAt time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
		Expires:  expiresAt,
		MaxAge:   int(time.Until(expiresAt).Seconds()),
	})
}

func (s *Server) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   s.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
}

func (s *Server) getFamily(w http.ResponseWriter, r *http.Request) {
	family, err := s.store.GetFamily(r.Context(), currentFamilyID(r), currentUser(r).ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	members, err := s.store.ListMembers(r.Context(), family.ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	invites, err := s.store.ListActiveInvites(r.Context(), family.ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, familyResponse{Family: family, Members: members, Invites: invites})
}

func (s *Server) createInvite(w http.ResponseWriter, r *http.Request) {
	if currentRole(r) != "owner" {
		writeError(w, http.StatusForbidden, "只有家庭拥有者可以邀请成员")
		return
	}
	var in roleInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Role = trim(in.Role)
	if in.Role == "" {
		in.Role = "editor"
	}
	if !isOneOf(in.Role, []string{"editor", "viewer"}) {
		badRequest(w, "成员角色不正确")
		return
	}
	code, err := newInviteCode()
	if err != nil {
		handleStoreError(w, err)
		return
	}
	invite, err := s.store.CreateInvite(r.Context(), currentFamilyID(r), in.Role, code, currentUser(r).ID, time.Now().Add(7*24*time.Hour), 10)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "invite.create", "invite", invite.ID, invite.Code, map[string]any{"role": invite.Role})
	writeJSON(w, http.StatusCreated, invite)
}

func (s *Server) updateMemberRole(w http.ResponseWriter, r *http.Request) {
	if currentRole(r) != "owner" {
		writeError(w, http.StatusForbidden, "只有家庭拥有者可以修改角色")
		return
	}
	targetID := chiURLParam(r, "userId")
	if targetID == currentUser(r).ID {
		badRequest(w, "不能修改自己的角色")
		return
	}
	var in roleInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Role = trim(in.Role)
	if !isOneOf(in.Role, []string{"editor", "viewer"}) {
		badRequest(w, "角色只能是编辑者或只读")
		return
	}
	target, err := s.store.GetUserByID(r.Context(), targetID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.UpdateMemberRole(r.Context(), currentFamilyID(r), targetID, in.Role); err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "member.role", "member", target.ID, target.Name, map[string]any{"role": in.Role})
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) removeMember(w http.ResponseWriter, r *http.Request) {
	if currentRole(r) != "owner" {
		writeError(w, http.StatusForbidden, "只有家庭拥有者可以移除成员")
		return
	}
	targetID := chiURLParam(r, "userId")
	if targetID == currentUser(r).ID {
		badRequest(w, "不能移除自己")
		return
	}
	target, err := s.store.GetUserByID(r.Context(), targetID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.RemoveMember(r.Context(), currentFamilyID(r), targetID); err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "member.remove", "member", target.ID, target.Name, nil)
	w.WriteHeader(http.StatusNoContent)
}

func newToken() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func newInviteCode() (string, error) {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	buf := make([]byte, 8)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	out := make([]byte, len(buf))
	for i, b := range buf {
		out[i] = alphabet[int(b)%len(alphabet)]
	}
	return string(out), nil
}

func chiURLParam(r *http.Request, name string) string {
	return chi.URLParam(r, name)
}
