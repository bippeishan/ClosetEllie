package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
)

// Config holds every runtime knob the API needs. Defaults are aligned with the
// ports used by docker-compose.yml and scripts/dev.sh so `make dev` works with
// zero configuration.
type Config struct {
	Addr               string
	DatabaseURL        string
	UploadDir          string
	MaxUploadMB        int64
	AllowedOrigins     []string
	CookieSecure       bool
	SessionTTLHours    int64
	PlatformAdminEmail string
	PublicAppURL       string
	WeChatAppID        string
	WeChatAppSecret    string
}

func Load() Config {
	loadDotEnv(".env")
	loadDotEnv("../.env")

	cfg := Config{
		Addr:               env("ADDR", ":8130"),
		DatabaseURL:        env("DATABASE_URL", "postgres://closetellie:closetellie@localhost:5443/closetellie?sslmode=disable"),
		UploadDir:          env("UPLOAD_DIR", "./data/uploads"),
		MaxUploadMB:        envInt("MAX_UPLOAD_MB", 8),
		CookieSecure:       envBool("COOKIE_SECURE", false),
		SessionTTLHours:    envInt("SESSION_TTL_HOURS", 24*30),
		PlatformAdminEmail: strings.ToLower(env("PLATFORM_ADMIN_EMAIL", "")),
		PublicAppURL:       strings.TrimRight(env("PUBLIC_APP_URL", "http://localhost:5193"), "/"),
		WeChatAppID:        env("WECHAT_APP_ID", ""),
		WeChatAppSecret:    env("WECHAT_APP_SECRET", ""),
	}
	for _, origin := range strings.Split(env("ALLOWED_ORIGINS", "http://localhost:5193,http://127.0.0.1:5193"), ",") {
		if origin = strings.TrimSpace(origin); origin != "" {
			cfg.AllowedOrigins = append(cfg.AllowedOrigins, origin)
		}
	}
	return cfg
}

func env(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int64) int64 {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			return n
		}
	}
	return fallback
}

func envBool(key string, fallback bool) bool {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if b, err := strconv.ParseBool(v); err == nil {
			return b
		}
	}
	return fallback
}

// loadDotEnv is a deliberately tiny .env reader: KEY=VALUE pairs, # comments and
// optional single/double quotes. Values already present in the environment win.
func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.TrimSpace(value)
		value = strings.Trim(value, `"'`)
		if key == "" || os.Getenv(key) != "" {
			continue
		}
		_ = os.Setenv(key, value)
	}
}
