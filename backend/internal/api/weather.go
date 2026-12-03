package api

import (
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const openMeteoBase = "https://api.open-meteo.com/v1/forecast"
const openMeteoGeocoding = "https://geocoding-api.open-meteo.com/v1/search"

var weatherHTTPClient = &http.Client{Timeout: 6 * time.Second}

type weatherCacheEntry struct {
	data      currentWeatherResponse
	expiresAt time.Time
}

type currentWeatherResponse struct {
	Location    string  `json:"location"`
	Weather     string  `json:"weather"`
	Temperature int     `json:"temperature"`
	FeelsLike   int     `json:"feelsLike"`
	Humidity    int     `json:"humidity"`
	WindSpeed   int     `json:"windSpeed"`
	ObservedAt  string  `json:"observedAt"`
	Source      string  `json:"source"`
	UVIndex     float64 `json:"uvIndex"`
}

type weatherLocation struct {
	ID        int     `json:"id"`
	Name      string  `json:"name"`
	Admin1    string  `json:"admin1"`
	Country   string  `json:"country"`
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type locationSearchResponse struct {
	Results []weatherLocation `json:"results"`
}

type openMeteoResponse struct {
	Current struct {
		Time          string  `json:"time"`
		Temperature   float64 `json:"temperature_2m"`
		FeelsLike     float64 `json:"apparent_temperature"`
		Humidity      int     `json:"relative_humidity_2m"`
		Precipitation float64 `json:"precipitation"`
		WeatherCode   int     `json:"weather_code"`
		WindSpeed     float64 `json:"wind_speed_10m"`
	} `json:"current"`
	Daily struct {
		UVIndexMax []float64 `json:"uv_index_max"`
	} `json:"daily"`
}

func (s *Server) currentWeather(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	latitude, errLat := strconv.ParseFloat(q.Get("latitude"), 64)
	longitude, errLon := strconv.ParseFloat(q.Get("longitude"), 64)
	if errLat != nil || errLon != nil || math.IsNaN(latitude) || math.IsNaN(longitude) ||
		latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 {
		badRequest(w, "定位坐标不正确")
		return
	}
	location := strings.TrimSpace(q.Get("location"))
	cacheKey := fmt.Sprintf("%.2f,%.2f", latitude, longitude)
	now := time.Now()
	s.weatherMu.Lock()
	if cached, ok := s.weatherCache[cacheKey]; ok && cached.expiresAt.After(now) {
		s.weatherMu.Unlock()
		cached.data.Location = locationOr(cached.data.Location, location)
		writeJSON(w, http.StatusOK, cached.data)
		return
	}
	s.weatherMu.Unlock()

	query := url.Values{}
	query.Set("latitude", strconv.FormatFloat(latitude, 'f', 4, 64))
	query.Set("longitude", strconv.FormatFloat(longitude, 'f', 4, 64))
	query.Set("current", "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m")
	query.Set("daily", "uv_index_max")
	query.Set("temperature_unit", "celsius")
	query.Set("wind_speed_unit", "kmh")
	query.Set("timezone", "auto")

	request, err := http.NewRequestWithContext(r.Context(), http.MethodGet, openMeteoBase+"?"+query.Encode(), nil)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	response, err := weatherHTTPClient.Do(request)
	if err != nil {
		writeError(w, http.StatusBadGateway, "暂时无法获取天气，请稍后重试或手动选择天气")
		return
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		writeError(w, http.StatusBadGateway, "天气服务暂时不可用，请稍后重试")
		return
	}
	var upstream openMeteoResponse
	if err := json.NewDecoder(response.Body).Decode(&upstream); err != nil {
		writeError(w, http.StatusBadGateway, "天气服务返回了无效数据")
		return
	}
	result := currentWeatherResponse{
		Location:    location,
		Weather:     mapWeatherCode(upstream.Current.WeatherCode),
		Temperature: int(math.Round(upstream.Current.Temperature)),
		FeelsLike:   int(math.Round(upstream.Current.FeelsLike)),
		Humidity:    upstream.Current.Humidity,
		WindSpeed:   int(math.Round(upstream.Current.WindSpeed)),
		ObservedAt:  upstream.Current.Time,
		Source:      "Open-Meteo",
	}
	if len(upstream.Daily.UVIndexMax) > 0 {
		result.UVIndex = upstream.Daily.UVIndexMax[0]
	}
	s.weatherMu.Lock()
	s.weatherCache[cacheKey] = weatherCacheEntry{data: result, expiresAt: now.Add(10 * time.Minute)}
	s.weatherMu.Unlock()
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) searchWeatherCities(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimSpace(r.URL.Query().Get("q"))
	if len([]rune(name)) < 2 {
		writeJSON(w, http.StatusOK, []weatherLocation{})
		return
	}
	query := url.Values{}
	query.Set("name", name)
	query.Set("count", "8")
	query.Set("language", "zh")
	query.Set("format", "json")
	request, err := http.NewRequestWithContext(r.Context(), http.MethodGet, openMeteoGeocoding+"?"+query.Encode(), nil)
	if err != nil {
		handleStoreError(w, err)
		return
	}
	response, err := weatherHTTPClient.Do(request)
	if err != nil {
		writeError(w, http.StatusBadGateway, "城市搜索暂时不可用")
		return
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		writeError(w, http.StatusBadGateway, "城市搜索暂时不可用")
		return
	}
	var result locationSearchResponse
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		writeError(w, http.StatusBadGateway, "城市搜索返回了无效数据")
		return
	}
	if result.Results == nil {
		result.Results = []weatherLocation{}
	}
	writeJSON(w, http.StatusOK, result.Results)
}

func mapWeatherCode(code int) string {
	switch code {
	case 0:
		return "晴"
	case 1, 2, 3, 45, 48:
		return "多云"
	case 71, 73, 75, 77, 85, 86:
		return "雪"
	default:
		if (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99) {
			return "雨"
		}
		return "多云"
	}
}

func locationOr(primary, fallback string) string {
	if fallback != "" {
		return fallback
	}
	return primary
}
