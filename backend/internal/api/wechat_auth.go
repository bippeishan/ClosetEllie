package api

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/bippeishan/closetellie/backend/internal/store"
	"golang.org/x/crypto/bcrypt"
)

type wechatLoginInput struct {
	Code string `json:"code"`
}
type wechatSessionResponse struct {
	OpenID     string `json:"openid"`
	SessionKey string `json:"session_key"`
	ErrCode    int    `json:"errcode"`
	ErrMsg     string `json:"errmsg"`
}

func (s *Server) wechatLogin(w http.ResponseWriter, r *http.Request) {
	if s.cfg.WeChatAppID == "" || s.cfg.WeChatAppSecret == "" {
		writeError(w, http.StatusServiceUnavailable, "微信登录尚未配置，请联系管理员设置 AppID 和 AppSecret")
		return
	}
	var in wechatLoginInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Code = strings.TrimSpace(in.Code)
	if in.Code == "" {
		badRequest(w, "微信登录凭证不能为空")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	endpoint := "https://api.weixin.qq.com/sns/jscode2session?appid=" + url.QueryEscape(s.cfg.WeChatAppID) + "&secret=" + url.QueryEscape(s.cfg.WeChatAppSecret) + "&js_code=" + url.QueryEscape(in.Code) + "&grant_type=authorization_code"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	response, err := http.DefaultClient.Do(req)
	if err != nil {
		writeError(w, http.StatusBadGateway, "暂时无法连接微信登录服务")
		return
	}
	defer response.Body.Close()
	var wx wechatSessionResponse
	if err = json.NewDecoder(response.Body).Decode(&wx); err != nil {
		writeError(w, http.StatusBadGateway, "微信登录响应无效")
		return
	}
	if wx.ErrCode != 0 || wx.OpenID == "" {
		writeError(w, http.StatusUnauthorized, "微信登录凭证无效或已过期，请重试")
		return
	}
	user, err := s.store.GetUserByWechatOpenID(r.Context(), wx.OpenID)
	if store.IsNotFound(err) {
		user, err = s.createWechatUser(r.Context(), wx.OpenID)
	}
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if _, _, err = s.store.GetMembership(r.Context(), user.ID); store.IsNotFound(err) {
		if err = s.attachNewUser(r.Context(), user, ""); err != nil {
			handleStoreError(w, err)
			return
		}
	} else if err != nil {
		handleStoreError(w, err)
		return
	}
	if err = s.startSession(r.Context(), w, user); err != nil {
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

func (s *Server) createWechatUser(ctx context.Context, openID string) (models.User, error) {
	random := make([]byte, 32)
	if _, err := rand.Read(random); err != nil {
		return models.User{}, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(hex.EncodeToString(random)), bcrypt.DefaultCost)
	if err != nil {
		return models.User{}, err
	}
	user, err := s.store.CreateWechatUser(ctx, openID, "微信用户", string(hash))
	if err == nil {
		return user, nil
	}
	existing, lookupErr := s.store.GetUserByWechatOpenID(ctx, openID)
	if lookupErr == nil {
		return existing, nil
	}
	return models.User{}, fmt.Errorf("create 微信用户: %w", errors.Join(err, lookupErr))
}
