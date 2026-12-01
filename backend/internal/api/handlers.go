package api

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/bippeishan/closetellie/backend/internal/recommend"
	"github.com/bippeishan/closetellie/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

func (s *Server) listBabies(w http.ResponseWriter, r *http.Request) {
	babies, err := s.store.ListBabies(r.Context())
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, babies)
}

func (s *Server) getBaby(w http.ResponseWriter, r *http.Request) {
	baby, err := s.store.GetBaby(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, baby)
}

func (s *Server) createBaby(w http.ResponseWriter, r *http.Request) {
	var in models.BabyInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if err := validateBaby(&in); err != nil {
		badRequest(w, err.Error())
		return
	}
	baby, err := s.store.CreateBaby(r.Context(), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, baby)
}

func (s *Server) updateBaby(w http.ResponseWriter, r *http.Request) {
	var in models.BabyInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if err := validateBaby(&in); err != nil {
		badRequest(w, err.Error())
		return
	}
	baby, err := s.store.UpdateBaby(r.Context(), chi.URLParam(r, "id"), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, baby)
}

func (s *Server) deleteBaby(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteBaby(r.Context(), chi.URLParam(r, "id")); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listGarments(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := store.GarmentFilter{
		BabyID:   strings.TrimSpace(q.Get("baby_id")),
		Category: strings.TrimSpace(q.Get("category")),
		Season:   strings.TrimSpace(q.Get("season")),
		Status:   strings.TrimSpace(q.Get("status")),
		Query:    strings.TrimSpace(q.Get("q")),
		Favorite: q.Get("favorite") == "1" || q.Get("favorite") == "true",
	}
	if filter.BabyID != "" && !validUUID(filter.BabyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	garments, err := s.store.ListGarments(r.Context(), filter)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, garments)
}

func (s *Server) getGarment(w http.ResponseWriter, r *http.Request) {
	garment, err := s.store.GetGarment(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, garment)
}

func (s *Server) createGarment(w http.ResponseWriter, r *http.Request) {
	var in models.GarmentInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if err := validateGarment(&in); err != nil {
		badRequest(w, err.Error())
		return
	}
	garment, err := s.store.CreateGarment(r.Context(), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, garment)
}

func (s *Server) updateGarment(w http.ResponseWriter, r *http.Request) {
	var in models.GarmentInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if err := validateGarment(&in); err != nil {
		badRequest(w, err.Error())
		return
	}
	garment, err := s.store.UpdateGarment(r.Context(), chi.URLParam(r, "id"), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, garment)
}

func (s *Server) deleteGarment(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteGarment(r.Context(), chi.URLParam(r, "id")); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listOutfits(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := store.OutfitFilter{
		BabyID: strings.TrimSpace(q.Get("baby_id")),
		From:   strings.TrimSpace(q.Get("from")),
		To:     strings.TrimSpace(q.Get("to")),
	}
	if filter.BabyID != "" && !validUUID(filter.BabyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	if filter.From != "" && !recommend.ParseDate(filter.From) {
		badRequest(w, "开始日期格式需要是 YYYY-MM-DD")
		return
	}
	if filter.To != "" && !recommend.ParseDate(filter.To) {
		badRequest(w, "结束日期格式需要是 YYYY-MM-DD")
		return
	}
	if q.Get("limit") != "" {
		if n, err := strconv.Atoi(q.Get("limit")); err == nil {
			filter.Limit = n
		}
	}
	outfits, err := s.store.ListOutfits(r.Context(), filter)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, outfits)
}

func (s *Server) getOutfit(w http.ResponseWriter, r *http.Request) {
	outfit, err := s.store.GetOutfit(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, outfit)
}

func (s *Server) createOutfit(w http.ResponseWriter, r *http.Request) {
	var in models.OutfitInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if err := validateOutfit(&in); err != nil {
		badRequest(w, err.Error())
		return
	}
	if in.WornOn == "" {
		in.WornOn = time.Now().Format("2006-01-02")
	}
	if !recommend.ParseDate(in.WornOn) {
		badRequest(w, "日期格式需要是 YYYY-MM-DD")
		return
	}
	if len(in.ItemIDs) == 0 {
		badRequest(w, "请至少选择一件衣服")
		return
	}
	unique := make([]string, 0, len(in.ItemIDs))
	seen := make(map[string]bool, len(in.ItemIDs))
	for _, id := range in.ItemIDs {
		if !validUUID(id) {
			badRequest(w, "衣服 ID 不正确")
			return
		}
		if seen[id] {
			continue
		}
		seen[id] = true
		if _, err := s.store.GetGarment(r.Context(), id); err != nil {
			if store.IsNotFound(err) {
				badRequest(w, "有一件衣服已经不在衣橱里了")
				return
			}
			handleStoreError(w, err)
			return
		}
		unique = append(unique, id)
	}
	in.ItemIDs = unique
	outfit, err := s.store.CreateOutfit(r.Context(), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, outfit)
}

func (s *Server) deleteOutfit(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteOutfit(r.Context(), chi.URLParam(r, "id")); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) suggest(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	babyID := strings.TrimSpace(q.Get("baby_id"))
	if babyID != "" && !validUUID(babyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	occasion := strings.TrimSpace(q.Get("occasion"))
	if occasion == "" {
		occasion = "外出"
	}
	weather := strings.TrimSpace(q.Get("weather"))
	if weather == "" {
		weather = "晴"
	}
	date := strings.TrimSpace(q.Get("date"))
	if date == "" {
		date = time.Now().Format("2006-01-02")
	}
	if !recommend.ParseDate(date) {
		badRequest(w, "日期格式需要是 YYYY-MM-DD")
		return
	}
	exclude := make([]string, 0, 6)
	for _, id := range strings.Split(q.Get("exclude"), ",") {
		if id = strings.TrimSpace(id); validUUID(id) {
			exclude = append(exclude, id)
		}
	}
	refresh := int64(0)
	if raw := q.Get("refresh"); raw != "" {
		refresh, _ = strconv.ParseInt(raw, 10, 64)
	}
	temperature := recommend.ParseTemperature(q.Get("temperature"))

	garments, err := s.store.ListGarments(r.Context(), store.GarmentFilter{BabyID: babyID, Status: "in_closet"})
	if err != nil {
		handleStoreError(w, err)
		return
	}

	suggestion := recommend.Suggest(garments, recommend.Params{
		Date:        date,
		Occasion:    occasion,
		Weather:     weather,
		Temperature: temperature,
		Exclude:     exclude,
		Refresh:     refresh,
	})
	if len(suggestion.Items) == 0 {
		suggestion.Tips = []string{"衣橱还是空的，先去「我的衣橱」录入几件衣服吧。"}
	}
	writeJSON(w, http.StatusOK, suggestion)
}

func (s *Server) stats(w http.ResponseWriter, r *http.Request) {
	babyID := strings.TrimSpace(r.URL.Query().Get("baby_id"))
	if babyID != "" && !validUUID(babyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	stats, err := s.store.Stats(r.Context(), babyID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, stats)
}
