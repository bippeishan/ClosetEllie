package api

import (
	"encoding/json"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func (s *Server) recognizeGarment(w http.ResponseWriter, r *http.Request) {
	var input struct {
		ImageURL string `json:"imageUrl"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil || !strings.HasPrefix(input.ImageURL, "/uploads/") {
		writeError(w, http.StatusBadRequest, "请先上传一张衣物照片")
		return
	}
	relative := filepath.Clean(strings.TrimPrefix(input.ImageURL, "/uploads/"))
	if relative == "." || strings.HasPrefix(relative, "..") {
		writeError(w, http.StatusBadRequest, "图片地址不正确")
		return
	}
	file, err := os.Open(filepath.Join(s.cfg.UploadDir, relative))
	if err != nil {
		writeError(w, http.StatusBadRequest, "找不到这张衣物照片")
		return
	}
	defer file.Close()
	imageInfo, _, err := image.Decode(file)
	if err != nil {
		writeError(w, http.StatusBadRequest, "暂时无法读取这张照片")
		return
	}
	result := inferGarmentAttributes(imageInfo)
	result.ImageURL = input.ImageURL
	writeJSON(w, http.StatusOK, result)
}

func inferGarmentAttributes(img image.Image) models.GarmentRecognition {
	bounds := img.Bounds()
	var r, g, b, count uint64
	stepX := maxInt(1, bounds.Dx()/40)
	stepY := maxInt(1, bounds.Dy()/40)
	for y := bounds.Min.Y; y < bounds.Max.Y; y += stepY {
		for x := bounds.Min.X; x < bounds.Max.X; x += stepX {
			red, green, blue, _ := img.At(x, y).RGBA()
			r += uint64(red >> 8)
			g += uint64(green >> 8)
			b += uint64(blue >> 8)
			count++
		}
	}
	color := "彩色"
	if count > 0 {
		avgR, avgG, avgB := r/count, g/count, b/count
		color = classifyColor(avgR, avgG, avgB)
	}
	return models.GarmentRecognition{
		Category:   "上装",
		Color:      color,
		Pattern:    "纯色",
		Fit:        "合身",
		Confidence: 0.35,
		Message:    fmt.Sprintf("已根据照片颜色生成初步识别结果（%.0f%%），请核对分类、图案和版型", 35.0),
	}
}

func classifyColor(r, g, b uint64) string {
	max, min := r, r
	if g > max {
		max = g
	}
	if b > max {
		max = b
	}
	if g < min {
		min = g
	}
	if b < min {
		min = b
	}
	if max-min < 18 {
		if max < 70 {
			return "深灰"
		}
		if max > 210 {
			return "云白"
		}
		return "浅灰"
	}
	if r > 180 && g > 150 && b < 130 {
		return "鹅黄"
	}
	if r > 160 && g > 100 && b < 100 {
		return "砖红"
	}
	if b > r+25 && b > g+10 {
		return "雾霾蓝"
	}
	if g > r+20 && g > b+10 {
		return "薄荷绿"
	}
	if r > g+35 && r > b+35 {
		return "栗色"
	}
	return "彩色"
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
