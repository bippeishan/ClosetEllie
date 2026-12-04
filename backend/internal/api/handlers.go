package api

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/bippeishan/closetellie/backend/internal/recommend"
	"github.com/bippeishan/closetellie/backend/internal/store"
	"github.com/go-chi/chi/v5"
)

func (s *Server) getYuanbaoAccount(w http.ResponseWriter, r *http.Request) {
	account, err := s.store.GetYuanbaoAccount(r.Context(), currentUser(r).ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, account)
}

func (s *Server) listYuanbaoLedger(w http.ResponseWriter, r *http.Request) {
	entries, err := s.store.ListYuanbaoLedger(r.Context(), currentUser(r).ID, 20)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, entries)
}

func (s *Server) videoRewardStatus(w http.ResponseWriter, r *http.Request) {
	status, err := s.store.GetVideoRewardStatus(r.Context(), currentUser(r).ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, status)
}

func (s *Server) claimVideoReward(w http.ResponseWriter, r *http.Request) {
	var in models.VideoRewardClaim
	if !decodeJSON(w, r, &in) {
		return
	}
	in.ReferenceID = strings.TrimSpace(in.ReferenceID)
	if !validUUID(in.ReferenceID) {
		badRequest(w, "奖励凭证不正确")
		return
	}
	if in.Mode != "development" && in.Mode != "wechat_rewarded_video" {
		badRequest(w, "奖励模式不正确")
		return
	}
	account, credited, err := s.store.ClaimVideoReward(r.Context(), currentUser(r).ID, in.ReferenceID)
	if err != nil {
		if strings.Contains(err.Error(), "今日视频奖励") {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"account": account, "credited": credited})
}

func (s *Server) getWardrobeCapacity(w http.ResponseWriter, r *http.Request) {
	capacity, err := s.store.GetWardrobeCapacity(r.Context(), currentUser(r).ID, currentFamilyID(r))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, capacity)
}

func (s *Server) expandWardrobe(w http.ResponseWriter, r *http.Request) {
	var in models.WardrobeExpansion
	if !decodeJSON(w, r, &in) {
		return
	}
	capacity, cost, err := s.store.ExpandWardrobe(r.Context(), currentUser(r).ID, currentFamilyID(r), in.Slots)
	if err != nil {
		if strings.Contains(err.Error(), "元宝") || strings.Contains(err.Error(), "容量") {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"capacity": capacity, "cost": cost})
}

func (s *Server) listBabies(w http.ResponseWriter, r *http.Request) {
	babies, err := s.store.ListBabies(r.Context(), currentFamilyID(r))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, babies)
}

func (s *Server) getBaby(w http.ResponseWriter, r *http.Request) {
	baby, err := s.store.GetBaby(r.Context(), currentFamilyID(r), chi.URLParam(r, "id"))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, baby)
}

func (s *Server) listSizeReminders(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	babyID := chi.URLParam(r, "id")
	if !validUUID(babyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	baby, err := s.store.GetBaby(r.Context(), familyID, babyID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	reminders, err := s.store.ListSizeReminders(r.Context(), familyID, babyID, baby.HeightCm)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, reminders)
}

func (s *Server) getGrowth(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	babyID := chi.URLParam(r, "id")
	if !validUUID(babyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	baby, err := s.store.GetBaby(r.Context(), familyID, babyID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	measurements, err := s.store.ListGrowthMeasurements(r.Context(), familyID, babyID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, models.GrowthResponse{Measurements: measurements, Recommendation: recommendSize(baby.HeightCm)})
}

func (s *Server) saveGrowth(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	babyID := chi.URLParam(r, "id")
	if !validUUID(babyID) {
		badRequest(w, "宝宝 ID 不正确")
		return
	}
	var in models.GrowthMeasurementInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if _, err := time.Parse("2006-01-02", strings.TrimSpace(in.MeasuredOn)); err != nil {
		badRequest(w, "测量日期格式需要是 YYYY-MM-DD")
		return
	}
	in.MeasuredOn = strings.TrimSpace(in.MeasuredOn)
	if in.HeightCm <= 0 || in.HeightCm > 200 {
		badRequest(w, "身高需要填写 0 到 200 之间的数字")
		return
	}
	if in.WeightKg != nil && (*in.WeightKg <= 0 || *in.WeightKg > 100) {
		badRequest(w, "体重需要填写 0 到 100 之间的数字")
		return
	}
	measurement, err := s.store.SaveGrowthMeasurement(r.Context(), familyID, babyID, in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, measurement)
}

func recommendSize(height *float64) models.SizeRecommendation {
	if height == nil {
		return models.SizeRecommendation{Message: "补充宝宝身高后，就能看到建议尺码"}
	}
	ranges := []struct {
		size, label string
		max         float64
	}{
		{"50", "45–55 cm", 55}, {"60", "55–65 cm", 65}, {"70", "65–75 cm", 75},
		{"80", "75–85 cm", 85}, {"90", "85–95 cm", 95}, {"100", "95–105 cm", 105},
		{"110", "105–115 cm", 115}, {"120", "115–125 cm", 125}, {"130", "125–135 cm", 135},
		{"140", "135–145 cm", 145},
	}
	for _, item := range ranges {
		if *height <= item.max {
			return models.SizeRecommendation{Size: item.size, Range: item.label, HeightCm: height, Message: fmt.Sprintf("按 %.1f cm 身高，优先关注 %s 码；不同品牌请以尺码表为准", *height, item.size)}
		}
	}
	return models.SizeRecommendation{Size: "140+", Range: "145 cm 以上", HeightCm: height, Message: "身高超过 145 cm，建议按品牌尺码表选择"}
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
	baby, err := s.store.CreateBaby(r.Context(), currentFamilyID(r), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "baby.create", "baby", baby.ID, baby.Name, map[string]any{"gender": baby.Gender})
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
	baby, err := s.store.UpdateBaby(r.Context(), currentFamilyID(r), chi.URLParam(r, "id"), in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "baby.update", "baby", baby.ID, baby.Name, nil)
	writeJSON(w, http.StatusOK, baby)
}

func (s *Server) deleteBaby(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	id := chi.URLParam(r, "id")
	baby, err := s.store.GetBaby(r.Context(), familyID, id)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.DeleteBaby(r.Context(), familyID, id); err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "baby.archive", "baby", baby.ID, baby.Name, nil)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listGarments(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := store.GarmentFilter{
		FamilyID: currentFamilyID(r),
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
	garment, err := s.store.GetGarment(r.Context(), currentFamilyID(r), chi.URLParam(r, "id"))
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
	if _, err := s.store.GetBaby(r.Context(), currentFamilyID(r), in.BabyID); err != nil {
		if store.IsNotFound(err) {
			badRequest(w, "请选择当前家庭的宝宝")
			return
		}
		handleStoreError(w, err)
		return
	}
	garment, err := s.store.CreateGarmentWithCapacity(r.Context(), currentFamilyID(r), currentUser(r).ID, in)
	if err != nil {
		if strings.Contains(err.Error(), "容量") {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "garment.create", "garment", garment.ID, garment.Name, map[string]any{"babyId": garment.BabyID, "category": garment.Category})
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
	if _, err := s.store.GetBaby(r.Context(), currentFamilyID(r), in.BabyID); err != nil {
		if store.IsNotFound(err) {
			badRequest(w, "请选择当前家庭的宝宝")
			return
		}
		handleStoreError(w, err)
		return
	}
	garment, err := s.store.UpdateGarmentWithCapacity(r.Context(), currentFamilyID(r), currentUser(r).ID, chi.URLParam(r, "id"), in)
	if err != nil {
		if strings.Contains(err.Error(), "容量") {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "garment.update", "garment", garment.ID, garment.Name, map[string]any{"babyId": garment.BabyID, "status": garment.Status})
	writeJSON(w, http.StatusOK, garment)
}

func (s *Server) deleteGarment(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	id := chi.URLParam(r, "id")
	garment, err := s.store.GetGarment(r.Context(), familyID, id)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.DeleteGarment(r.Context(), familyID, id); err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "garment.delete", "garment", garment.ID, garment.Name, map[string]any{"babyId": garment.BabyID})
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listOutfits(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := store.OutfitFilter{
		FamilyID: currentFamilyID(r),
		BabyID:   strings.TrimSpace(q.Get("baby_id")),
		From:     strings.TrimSpace(q.Get("from")),
		To:       strings.TrimSpace(q.Get("to")),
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
	outfit, err := s.store.GetOutfit(r.Context(), currentFamilyID(r), chi.URLParam(r, "id"))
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
	if _, err := s.store.GetBaby(r.Context(), currentFamilyID(r), in.BabyID); err != nil {
		if store.IsNotFound(err) {
			badRequest(w, "请选择当前家庭的宝宝")
			return
		}
		handleStoreError(w, err)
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
		garment, err := s.store.GetGarment(r.Context(), currentFamilyID(r), id)
		if err != nil {
			if store.IsNotFound(err) {
				badRequest(w, "有一件衣服已经不在衣橱里了")
				return
			}
			handleStoreError(w, err)
			return
		}
		if garment.BabyID != in.BabyID {
			badRequest(w, "只能选择同一个宝宝的衣服")
			return
		}
		unique = append(unique, id)
	}
	in.ItemIDs = unique
	outfit, err := s.store.CreateOutfit(r.Context(), currentFamilyID(r), currentUser(r).ID, in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "outfit.create", "outfit", outfit.ID, outfit.Title, map[string]any{"babyId": outfit.BabyID, "items": len(outfit.Items)})
	writeJSON(w, http.StatusCreated, outfit)
}

func (s *Server) updateOutfit(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	id := chi.URLParam(r, "id")
	outfit, err := s.store.GetOutfit(r.Context(), familyID, id)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	var in models.OutfitUpdateInput
	if !decodeJSON(w, r, &in) {
		return
	}
	full := models.OutfitInput{BabyID: outfit.BabyID, WornOn: in.WornOn, Title: in.Title, Occasion: in.Occasion, Weather: in.Weather, Temperature: in.Temperature, Notes: in.Notes, Source: outfit.Source}
	if err := validateOutfit(&full); err != nil {
		badRequest(w, err.Error())
		return
	}
	if full.WornOn == "" {
		full.WornOn = outfit.WornOn
	}
	if !recommend.ParseDate(full.WornOn) {
		badRequest(w, "日期格式需要是 YYYY-MM-DD")
		return
	}
	update := models.OutfitUpdateInput{WornOn: full.WornOn, Title: full.Title, Occasion: full.Occasion, Weather: full.Weather, Temperature: full.Temperature, Notes: full.Notes}
	if err := s.store.UpdateOutfit(r.Context(), familyID, id, update); err != nil {
		handleStoreError(w, err)
		return
	}
	updated, err := s.store.GetOutfit(r.Context(), familyID, id)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "outfit.update", "outfit", updated.ID, updated.Title, map[string]any{"babyId": updated.BabyID})
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) deleteOutfit(w http.ResponseWriter, r *http.Request) {
	familyID := currentFamilyID(r)
	id := chi.URLParam(r, "id")
	outfit, err := s.store.GetOutfit(r.Context(), familyID, id)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	if err := s.store.DeleteOutfit(r.Context(), familyID, id); err != nil {
		handleStoreError(w, err)
		return
	}
	s.logOperation(r, "outfit.delete", "outfit", outfit.ID, outfit.Title, map[string]any{"babyId": outfit.BabyID})
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) suggest(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	babyID := strings.TrimSpace(q.Get("baby_id"))
	if !validUUID(babyID) {
		badRequest(w, "请选择宝宝")
		return
	}
	baby, err := s.store.GetBaby(r.Context(), currentFamilyID(r), babyID)
	if err != nil {
		if store.IsNotFound(err) {
			badRequest(w, "宝宝不存在")
			return
		}
		handleStoreError(w, err)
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

	garments, err := s.store.ListGarments(r.Context(), store.GarmentFilter{
		FamilyID: currentFamilyID(r),
		BabyID:   babyID,
		Status:   "in_closet",
	})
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
		HeightCm:    baby.HeightCm,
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
	if babyID != "" {
		if _, err := s.store.GetBaby(r.Context(), currentFamilyID(r), babyID); err != nil {
			if store.IsNotFound(err) {
				badRequest(w, "宝宝不存在")
				return
			}
			handleStoreError(w, err)
			return
		}
	}
	stats, err := s.store.Stats(r.Context(), currentFamilyID(r), babyID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, stats)
}
