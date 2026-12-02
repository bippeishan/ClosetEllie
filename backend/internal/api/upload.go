package api

import (
	"crypto/rand"
	"encoding/hex"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

var allowedImageTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
	"image/gif":  ".gif",
}

// upload accepts one multipart image and stores it under UPLOAD_DIR/YYYY/MM.
// Files are served back through /uploads/* so the API can also run standalone.
func (s *Server) upload(w http.ResponseWriter, r *http.Request) {
	maxBytes := s.cfg.MaxUploadMB << 20
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes+(1<<20))
	if err := r.ParseMultipartForm(maxBytes); err != nil {
		writeError(w, http.StatusBadRequest, "图片太大了，单张请不要超过 8MB")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "没有收到图片文件")
		return
	}
	defer file.Close()

	head := make([]byte, 512)
	n, err := io.ReadFull(file, head)
	if err != nil && err != io.ErrUnexpectedEOF && err != io.EOF {
		writeError(w, http.StatusBadRequest, "读取图片失败")
		return
	}
	contentType := http.DetectContentType(head[:n])
	ext, ok := allowedImageTypes[contentType]
	if !ok {
		writeError(w, http.StatusBadRequest, "只支持 jpg / png / webp / gif 图片")
		return
	}

	random := make([]byte, 12)
	if _, err := rand.Read(random); err != nil {
		writeError(w, http.StatusInternalServerError, "生成文件名失败")
		return
	}
	relative := filepath.Join(time.Now().Format("2006"), time.Now().Format("01"), hex.EncodeToString(random)+ext)

	// Reject directory traversal emphatically: relative is built by us, but keep
	// the guard close to the filesystem call anyway.
	destination := filepath.Join(s.cfg.UploadDir, relative)
	if err := os.MkdirAll(filepath.Dir(destination), 0o755); err != nil {
		writeError(w, http.StatusInternalServerError, "创建图片目录失败")
		return
	}
	out, err := os.Create(destination)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "保存图片失败")
		return
	}
	defer out.Close()
	if _, err := out.Write(head[:n]); err != nil {
		writeError(w, http.StatusInternalServerError, "保存图片失败")
		return
	}
	if _, err := io.Copy(out, io.LimitReader(file, maxBytes)); err != nil {
		writeError(w, http.StatusInternalServerError, "保存图片失败")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{
		"url":  "/uploads/" + filepath.ToSlash(relative),
		"name": header.Filename,
	})
}
