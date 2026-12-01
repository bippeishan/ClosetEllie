package recommend

import (
	"testing"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func garment(id, name, category, season string, warmth int) models.Garment {
	return models.Garment{
		ID:       id,
		Name:     name,
		Category: category,
		Season:   season,
		Warmth:   warmth,
		Status:   "in_closet",
	}
}

func ids(items []models.Garment) map[string]bool {
	result := make(map[string]bool, len(items))
	for _, item := range items {
		result[item.ID] = true
	}
	return result
}

func TestSeasonForFollowsFeelsLikeTemperature(t *testing.T) {
	cases := []struct {
		date string
		temp int
		want string
	}{
		{"2026-12-01", 30, "夏"},
		{"2026-12-01", 22, "春"},
		{"2026-07-15", 22, "夏"},
		{"2026-12-01", 16, "秋"},
		{"2026-12-01", 5, "冬"},
	}
	for _, tc := range cases {
		if got := seasonFor(tc.date, tc.temp); got != tc.want {
			t.Errorf("seasonFor(%s, %d) = %s, want %s", tc.date, tc.temp, got, tc.want)
		}
	}
}

func TestSuggestColdWeatherAddsOuter(t *testing.T) {
	wardrobe := []models.Garment{
		garment("top", "厚毛衣", "上装", "冬", 4),
		garment("bottom", "加绒长裤", "下装", "冬", 4),
		garment("outer", "羽绒服", "外套", "冬", 5),
		garment("shoes", "雪地靴", "鞋袜", "冬", 5),
	}
	got := Suggest(wardrobe, Params{Date: "2026-12-01", Occasion: "外出", Weather: "雪", Temperature: -2})
	set := ids(got.Items)
	if !set["outer"] {
		t.Fatalf("cold weather suggestion should include an outer layer, got %v", got.Items)
	}
	if len(set) != len(got.Items) {
		t.Fatalf("suggestion contains duplicate garments: %v", got.Items)
	}
}

func TestSuggestWarmWeatherSkipsOuter(t *testing.T) {
	wardrobe := []models.Garment{
		garment("top", "短袖T", "上装", "夏", 1),
		garment("bottom", "短裤", "下装", "夏", 1),
		garment("outer", "羽绒服", "外套", "冬", 5),
		garment("shoes", "凉鞋", "鞋袜", "夏", 1),
	}
	got := Suggest(wardrobe, Params{Date: "2026-07-15", Occasion: "外出", Weather: "晴", Temperature: 31})
	set := ids(got.Items)
	if set["outer"] {
		t.Fatalf("hot weather suggestion should not add an outer layer, got %v", got.Items)
	}
	if !set["top"] || !set["bottom"] {
		t.Fatalf("hot weather suggestion should have top and bottom, got %v", got.Items)
	}
	if got.Season != "夏" {
		t.Fatalf("season = %s, want 夏", got.Season)
	}
}

func TestSuggestPrefersFreshGarmentOverRecentlyWorn(t *testing.T) {
	last := "2026-11-30"
	worn := garment("worn", "昨天穿过的长袖", "上装", "春", 2)
	worn.LastWorn = &last
	fresh := garment("fresh", "还没穿过的长袖", "上装", "春", 2)
	wardrobe := []models.Garment{worn, fresh, garment("bottom", "长裤", "下装", "春", 2)}

	got := Suggest(wardrobe, Params{Date: "2026-12-01", Occasion: "外出", Weather: "晴", Temperature: 22})
	set := ids(got.Items)
	if set["worn"] || !set["fresh"] {
		t.Fatalf("expected the fresh top, got %v", got.Items)
	}
}

func TestSuggestHonoursExclusions(t *testing.T) {
	wardrobe := []models.Garment{
		garment("a", "更爱的长袖", "上装", "春", 2),
		garment("b", "备选长袖", "上装", "春", 2),
		garment("bottom", "长裤", "下装", "春", 2),
	}
	wardrobe[0].Favorite = true
	got := Suggest(wardrobe, Params{
		Date:        "2026-12-01",
		Occasion:    "外出",
		Weather:     "晴",
		Temperature: 22,
		Exclude:     []string{"a"},
	})
	set := ids(got.Items)
	if set["a"] || !set["b"] {
		t.Fatalf("expected excluded garment to be skipped, got %v", got.Items)
	}
}

func TestSuggestReturnsTipsAndWarmth(t *testing.T) {
	wardrobe := []models.Garment{
		garment("top", "长袖T", "上装", "春", 3),
		garment("bottom", "长裤", "下装", "春", 3),
	}
	got := Suggest(wardrobe, Params{Date: "2026-12-01", Occasion: "外出", Weather: "雨", Temperature: 16})
	if len(got.Items) != 2 {
		t.Fatalf("expected 2 items, got %v", got.Items)
	}
	if got.Warmth < 1 || got.Warmth > 5 {
		t.Fatalf("warmth = %d, want 1..5", got.Warmth)
	}
	if len(got.Tips) == 0 {
		t.Fatal("expected at least one tip")
	}
	if got.Title == "" || got.Summary == "" {
		t.Fatalf("title and summary should not be empty: %q / %q", got.Title, got.Summary)
	}
}

func TestSuggestTreatsZeroDegreesAsCold(t *testing.T) {
	wardrobe := []models.Garment{
		garment("top", "厚毛衣", "上装", "冬", 4),
		garment("bottom", "加绒裤", "下装", "冬", 4),
		garment("outer", "羽绒服", "外套", "冬", 5),
	}
	got := Suggest(wardrobe, Params{Date: "2026-12-01", Occasion: "外出", Weather: "雪", Temperature: 0})
	if !ids(got.Items)["outer"] {
		t.Fatalf("0°C should be treated as cold, got %v", got.Items)
	}
}

func TestSuggestFallsBackToDressWhenSeparatesAreMissing(t *testing.T) {
	wardrobe := []models.Garment{
		garment("dress", "碎花连衣裙", "连衣裙", "夏", 1),
		garment("shoes", "凉鞋", "鞋袜", "夏", 1),
	}
	got := Suggest(wardrobe, Params{Date: "2026-07-15", Occasion: "外出", Weather: "晴", Temperature: 29})
	if !ids(got.Items)["dress"] {
		t.Fatalf("expected one-piece fallback, got %v", got.Items)
	}
}
