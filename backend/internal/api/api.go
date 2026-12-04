package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/config"
	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/bippeishan/closetellie/backend/internal/store"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

type Server struct {
	store *store.Store
	cfg   config.Config

	weatherMu    sync.Mutex
	weatherCache map[string]weatherCacheEntry
}

func NewServer(st *store.Store, cfg config.Config) *Server {
	return &Server{store: st, cfg: cfg, weatherCache: make(map[string]weatherCacheEntry)}
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)
	r.Use(s.cors)

	r.Get("/api/healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	r.Get("/api/readyz", s.ready)
	r.Get("/api/meta", meta)

	// Auth endpoints are public; everything else requires a session.
	r.Post("/api/auth/register", s.register)
	r.Post("/api/auth/wechat/login", s.wechatLogin)
	r.Post("/api/auth/password/forgot", s.requestPasswordReset)
	r.Post("/api/auth/password/reset", s.resetPassword)
	r.Post("/api/auth/logout", s.logout)
	r.Post("/api/auth/password/change", s.changePassword)
	r.Get("/api/auth/session", s.session)

	r.Group(func(r chi.Router) {
		r.Use(s.requireAuth)

		r.Get("/api/auth/me", s.me)
		r.Get("/api/family", s.getFamily)
		r.Get("/api/family/logs", s.listOperationLogs)
		r.Post("/api/family/invites", s.createInvite)
		r.Patch("/api/family/members/{userId}", s.updateMemberRole)
		r.Delete("/api/family/members/{userId}", s.removeMember)

		r.Post("/api/uploads", s.upload)
		uploads := http.StripPrefix("/uploads/", http.FileServer(http.Dir(s.cfg.UploadDir)))
		r.Handle("/uploads/*", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "public, max-age=86400")
			uploads.ServeHTTP(w, r)
		}))

		r.Route("/api/babies", func(r chi.Router) {
			r.Get("/", s.listBabies)
			r.Post("/", s.createBaby)
			r.Get("/{id}/growth", s.getGrowth)
			r.Post("/{id}/growth", s.saveGrowth)
			r.Get("/{id}/size-reminders", s.listSizeReminders)
			r.Get("/{id}", s.getBaby)
			r.Put("/{id}", s.updateBaby)
			r.Delete("/{id}", s.deleteBaby)
		})

		r.Route("/api/garments", func(r chi.Router) {
			r.Get("/", s.listGarments)
			r.Post("/", s.createGarment)
			r.Post("/recognize", s.recognizeGarment)
			r.Get("/{id}", s.getGarment)
			r.Put("/{id}", s.updateGarment)
			r.Delete("/{id}", s.deleteGarment)
		})

		r.Route("/api/outfits", func(r chi.Router) {
			r.Get("/", s.listOutfits)
			r.Post("/", s.createOutfit)
			r.Get("/{id}", s.getOutfit)
			r.Put("/{id}", s.updateOutfit)
			r.Delete("/{id}", s.deleteOutfit)
		})

		r.Get("/api/weather/current", s.currentWeather)
		r.Get("/api/weather/search", s.searchWeatherCities)
		r.Get("/api/yuanbao/account", s.getYuanbaoAccount)
		r.Get("/api/yuanbao/ledger", s.listYuanbaoLedger)
		r.Get("/api/yuanbao/video-reward/status", s.videoRewardStatus)
		r.Post("/api/yuanbao/video-reward/claim", s.claimVideoReward)
		r.Get("/api/wardrobe/capacity", s.getWardrobeCapacity)
		r.Post("/api/wardrobe/capacity/expand", s.expandWardrobe)
		r.Get("/api/suggest", s.suggest)
		r.Get("/api/community/posts", s.listCommunityPosts)
		r.Get("/api/community/my", s.myCommunityPosts)
		r.Post("/api/community/posts", s.createCommunityPost)
		r.Delete("/api/community/posts/{id}", s.deleteCommunityPost)
		r.Post("/api/community/posts/{id}/report", s.reportCommunityPost)
		r.Post("/api/events", s.trackEvent)
	})

	r.Group(func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Use(s.requirePlatformAdmin)
		r.Get("/api/admin/settings", s.getPlatformSettings)
		r.Put("/api/admin/settings", s.updatePlatformSettings)
		r.Get("/api/admin/overview", s.adminOverview)
		r.Get("/api/admin/reports", s.adminReports)
		r.Patch("/api/admin/reports/{id}", s.updateAdminReport)
		r.Get("/api/admin/experiments", s.adminExperiments)
		r.Post("/api/admin/experiments", s.createAdminExperiment)
		r.Patch("/api/admin/experiments/{id}", s.updateAdminExperiment)
	})

	return r
}

func (s *Server) ready(w http.ResponseWriter, r *http.Request) {
	if err := s.store.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "数据库还没准备好")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
}

func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			for _, allowed := range s.cfg.AllowedOrigins {
				if allowed == "*" || origin == allowed {
					w.Header().Set("Access-Control-Allow-Origin", origin)
					w.Header().Set("Vary", "Origin")
					break
				}
			}
		}
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Expose-Headers", "X-Session-Token")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		slog.Error("write json", "error", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "请求内容格式不正确")
		return false
	}
	return true
}

func handleStoreError(w http.ResponseWriter, err error) {
	if store.IsNotFound(err) {
		writeError(w, http.StatusNotFound, "没有找到这条记录")
		return
	}
	slog.Error("store error", "error", err)
	writeError(w, http.StatusInternalServerError, "服务器开小差了，请稍后再试")
}

func meta(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"categories": []string{"上装", "下装", "连衣裙", "连体衣", "外套", "睡衣", "鞋袜", "配饰"},
		"seasons":    []string{"春", "夏", "秋", "冬", "四季"},
		"statuses": []map[string]string{
			{"value": "in_closet", "label": "在衣橱"},
			{"value": "laundry", "label": "待洗"},
			{"value": "retired", "label": "已退役"},
		},
		"occasions": []string{"居家", "外出", "睡觉", "运动", "聚会"},
		"weathers":  []string{"晴", "多云", "雨", "雪"},
		"genders":   []string{"girl", "boy", "other"},
	})
}

func trim(s string) string { return strings.TrimSpace(s) }

func isOneOf(value string, allowed []string) bool {
	for _, a := range allowed {
		if value == a {
			return true
		}
	}
	return false
}

func validUUID(s string) bool {
	if len(s) != 36 {
		return false
	}
	for i, c := range s {
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		default:
			if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
				return false
			}
		}
	}
	return true
}

func badRequest(w http.ResponseWriter, message string) {
	writeError(w, http.StatusBadRequest, message)
}

func validateBaby(in *models.BabyInput) error {
	in.ProfileType = trim(in.ProfileType)
	if in.ProfileType == "" {
		in.ProfileType = "child"
	}
	if !isOneOf(in.ProfileType, []string{"adult", "child"}) {
		return errors.New("衣橱成员类型不正确")
	}
	in.Name = trim(in.Name)
	in.Gender = trim(in.Gender)
	in.Avatar = trim(in.Avatar)
	in.Notes = trim(in.Notes)
	in.ShoeSize = trim(in.ShoeSize)
	in.ClothingSize = trim(in.ClothingSize)
	in.TemperaturePreference = trim(in.TemperaturePreference)
	in.StylePreference = trim(in.StylePreference)
	in.MaterialSensitivity = trim(in.MaterialSensitivity)
	if in.Name == "" {
		return errors.New("衣橱成员名称不能为空")
	}
	if len([]rune(in.Name)) > 30 {
		return errors.New("衣橱成员名称太长啦")
	}
	if in.Gender == "" {
		if in.ProfileType == "adult" {
			in.Gender = "other"
		} else {
			in.Gender = "girl"
		}
	}
	if !isOneOf(in.Gender, []string{"girl", "boy", "female", "male", "other"}) {
		return errors.New("性别选项不正确")
	}
	if in.Avatar == "" {
		in.Avatar = "🐘"
	}
	if in.Birthday != nil {
		value := trim(*in.Birthday)
		if value == "" {
			in.Birthday = nil
		} else {
			if _, err := time.Parse("2006-01-02", value); err != nil {
				return errors.New("生日格式需要是 YYYY-MM-DD")
			}
			in.Birthday = &value
		}
	}
	if in.HeightCm != nil && (*in.HeightCm <= 0 || *in.HeightCm > 250) {
		return errors.New("身高需要填写 0 到 250 之间的数字")
	}
	if in.HeadCircumferenceCm != nil && (*in.HeadCircumferenceCm <= 0 || *in.HeadCircumferenceCm > 100) {
		return errors.New("头围需要填写 0 到 100 之间的数字")
	}
	return nil
}

func validateGarment(in *models.GarmentInput) error {
	in.Name = trim(in.Name)
	in.Category = trim(in.Category)
	in.Color = trim(in.Color)
	in.Brand = trim(in.Brand)
	in.Size = trim(in.Size)
	in.Season = trim(in.Season)
	in.Material = trim(in.Material)
	in.Pattern = trim(in.Pattern)
	in.Fit = trim(in.Fit)
	in.Status = trim(in.Status)
	in.ImageURL = trim(in.ImageURL)
	in.Notes = trim(in.Notes)

	if in.Name == "" {
		return errors.New("衣服名称不能为空")
	}
	if !isOneOf(in.Category, []string{"上装", "下装", "连衣裙", "连体衣", "外套", "睡衣", "鞋袜", "配饰"}) {
		return errors.New("衣服分类不正确")
	}
	if in.Season == "" {
		in.Season = "四季"
	}
	if !isOneOf(in.Season, []string{"春", "夏", "秋", "冬", "四季"}) {
		return errors.New("季节选项不正确")
	}
	if in.Status == "" {
		in.Status = "in_closet"
	}
	if !isOneOf(in.Status, []string{"in_closet", "laundry", "retired"}) {
		return errors.New("衣服状态不正确")
	}
	if in.Warmth == 0 {
		in.Warmth = 2
	}
	if in.Warmth < 1 || in.Warmth > 5 {
		return errors.New("保暖等级需要在 1 到 5 之间")
	}
	if !validUUID(in.BabyID) {
		return errors.New("请选择宝宝")
	}
	return nil
}

func validateOutfit(in *models.OutfitInput) error {
	in.WornOn = trim(in.WornOn)
	in.Title = trim(in.Title)
	in.Occasion = trim(in.Occasion)
	in.Weather = trim(in.Weather)
	in.Notes = trim(in.Notes)
	if in.Occasion == "" {
		in.Occasion = "外出"
	}
	if !isOneOf(in.Occasion, []string{"居家", "外出", "睡觉", "运动", "聚会"}) {
		return errors.New("场合选项不正确")
	}
	if in.Weather == "" {
		in.Weather = "晴"
	}
	if !isOneOf(in.Weather, []string{"晴", "多云", "雨", "雪"}) {
		return errors.New("天气选项不正确")
	}
	if in.Source == "" {
		in.Source = "manual"
	}
	if !isOneOf(in.Source, []string{"manual", "recommended"}) {
		in.Source = "manual"
	}
	if in.Temperature < -30 || in.Temperature > 50 {
		in.Temperature = 22
	}
	if !validUUID(in.BabyID) {
		return errors.New("请选择宝宝")
	}
	return nil
}
