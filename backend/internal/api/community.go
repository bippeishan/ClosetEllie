package api

import (
	"github.com/bippeishan/closetellie/backend/internal/models"
	"github.com/go-chi/chi/v5"
	"net/http"
	"strings"
)

func (s *Server) listCommunityPosts(w http.ResponseWriter, r *http.Request) {
	posts, err := s.store.ListCommunityPosts(r.Context(), currentUser(r).ID, 30)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, posts)
}
func (s *Server) myCommunityPosts(w http.ResponseWriter, r *http.Request) {
	posts, err := s.store.ListMyCommunityPosts(r.Context(), currentFamilyID(r), currentUser(r).ID)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, posts)
}
func (s *Server) createCommunityPost(w http.ResponseWriter, r *http.Request) {
	var in models.CommunityPostInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.PostType = strings.TrimSpace(in.PostType)
	in.Title = strings.TrimSpace(in.Title)
	in.Body = strings.TrimSpace(in.Body)
	in.ImageURL = strings.TrimSpace(in.ImageURL)
	if in.PostType != "outfit" && in.PostType != "growth" {
		badRequest(w, "内容类型不正确")
		return
	}
	if in.Title == "" {
		badRequest(w, "请填写标题")
		return
	}
	if len([]rune(in.Title)) > 80 || len([]rune(in.Body)) > 2000 {
		badRequest(w, "内容长度超过限制")
		return
	}
	if in.PostType == "outfit" {
		if !validUUID(in.OutfitID) {
			badRequest(w, "请选择要分享的穿搭")
			return
		}
		if _, err := s.store.GetOutfit(r.Context(), currentFamilyID(r), in.OutfitID); err != nil {
			badRequest(w, "请选择当前家庭的穿搭记录")
			return
		}
	} else {
		if !validUUID(in.BabyID) {
			badRequest(w, "请选择成员")
			return
		}
		baby, err := s.store.GetBaby(r.Context(), currentFamilyID(r), in.BabyID)
		if err != nil || baby.ProfileType != "child" {
			badRequest(w, "请选择当前家庭的宝宝档案")
			return
		}
	}
	p, err := s.store.CreateCommunityPost(r.Context(), currentFamilyID(r), currentUser(r).ID, currentUser(r).Name, in)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, p)
}
func (s *Server) reportCommunityPost(w http.ResponseWriter, r *http.Request) {
	var in models.CommunityReportInput
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Reason = strings.TrimSpace(in.Reason)
	if len([]rune(in.Reason)) < 2 || len([]rune(in.Reason)) > 200 {
		badRequest(w, "请填写 2 到 200 字的举报原因")
		return
	}
	if !validUUID(chi.URLParam(r, "id")) {
		badRequest(w, "帖子 ID 不正确")
		return
	}
	if err := s.store.ReportCommunityPost(r.Context(), currentUser(r).ID, chi.URLParam(r, "id"), in.Reason); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
func (s *Server) deleteCommunityPost(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteCommunityPost(r.Context(), currentFamilyID(r), currentUser(r).ID, chi.URLParam(r, "id")); err != nil {
		handleStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
func (s *Server) toggleCommunityLike(w http.ResponseWriter, r *http.Request) {
	p, err := s.store.ToggleCommunityLike(r.Context(), currentUser(r).ID, chi.URLParam(r, "id"))
	if err != nil {
		handleStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}
