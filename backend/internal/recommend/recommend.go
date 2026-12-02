package recommend

import (
	"fmt"
	"math"
	"math/rand"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

type Params struct {
	Date        string
	Occasion    string
	Weather     string
	Temperature int
	Exclude     []string
	Refresh     int64
	HeightCm    *float64
}

type slot struct {
	label      string
	categories []string
	optional   bool
}

// Suggest builds one outfit from the in-closet garments of a child. It is a
// scoring model rather than a rule engine: season + warmth fit dominate, then
// favourites and "not worn recently" nudge the pick. That keeps the result
// explainable while still varying between refreshes.
func Suggest(garments []models.Garment, p Params) models.Suggestion {
	if p.Date == "" {
		p.Date = time.Now().Format("2006-01-02")
	}
	if p.Occasion == "" {
		p.Occasion = "外出"
	}
	if p.Weather == "" {
		p.Weather = "晴"
	}

	rng := rand.New(rand.NewSource(time.Now().UnixNano() + p.Refresh*7919))
	season := seasonFor(p.Date, p.Temperature)
	target := targetWarmth(p.Temperature)
	excluded := make(map[string]bool, len(p.Exclude))
	for _, id := range p.Exclude {
		excluded[id] = true
	}

	available := make([]models.Garment, 0, len(garments))
	for _, g := range garments {
		if g.Status == "in_closet" {
			available = append(available, g)
		}
	}

	// 聚会优先一条连衣裙；天热时外出/居家也有机会选连体衣或裙子。
	onePiece := chooseOnePiece(available, p.Occasion, target, season, p.Date, excluded, rng)
	slots := planSlots(p.Occasion, target, onePiece != nil)

	used := make(map[string]bool)
	items := make([]models.Garment, 0, len(slots))
	if onePiece != nil {
		items = append(items, *onePiece)
		used[onePiece.ID] = true
	}

	for _, s := range slots {
		candidates := filterByCategory(available, s.categories, used)
		if len(candidates) == 0 {
			continue
		}
		scored := make(map[string]float64, len(candidates))
		for _, g := range candidates {
			scored[g.ID] = score(g, season, target, p.Date, excluded, rng)
			if colorCoherence(g, items) {
				scored[g.ID] += 8
			}
			if styleCoherence(g, items) {
				scored[g.ID] += 7
			}
			if p.HeightCm != nil {
				scored[g.ID] += sizeFit(g.Size, *p.HeightCm)
			}
		}
		sort.SliceStable(candidates, func(i, j int) bool {
			return scored[candidates[i].ID] > scored[candidates[j].ID]
		})
		chosen := candidates[0]
		items = append(items, chosen)
		used[chosen.ID] = true
	}

	suggestion := models.Suggestion{
		Occasion:    p.Occasion,
		Weather:     p.Weather,
		Temperature: p.Temperature,
		Season:      season,
		Items:       items,
		Warmth:      averageWarmth(items),
	}
	suggestion.Title = titleFor(p.Occasion, onePiece, rng)
	suggestion.Summary = summaryFor(p)
	suggestion.Tips = tipsFor(p, season, target, items)
	return suggestion
}

func seasonFor(date string, temp int) string {
	month := int(time.Now().Month())
	if d, err := time.Parse("2006-01-02", date); err == nil {
		month = int(d.Month())
	}
	// 体感温度比日历月份更重要：22°C 的十二月也应该按轻薄春装推荐。
	switch {
	case temp >= 27:
		return "夏"
	case temp >= 19:
		if month >= 6 && month <= 8 {
			return "夏"
		}
		return "春"
	case temp >= 11:
		return "秋"
	default:
		return "冬"
	}
}

func targetWarmth(temp int) float64 {
	switch {
	case temp >= 30:
		return 1
	case temp >= 26:
		return 1.5
	case temp >= 22:
		return 2
	case temp >= 18:
		return 2.5
	case temp >= 14:
		return 3
	case temp >= 9:
		return 3.5
	case temp >= 4:
		return 4
	default:
		return 5
	}
}

func chooseOnePiece(available []models.Garment, occasion string, target float64, season, date string, excluded map[string]bool, rng *rand.Rand) *models.Garment {
	// 聚会优先裙子；外出/居家在暖天有 35% 概率穿一件式。
	chance := 0.0
	if occasion == "聚会" {
		chance = 0.85
	} else if target <= 2.5 && (occasion == "外出" || occasion == "居家") {
		chance = 0.35
	}
	// 没有上装或下装时，一件式是唯一能凑成整套的选择。
	if occasion != "睡觉" {
		hasTop := len(filterByCategory(available, []string{"上装"}, nil)) > 0
		hasBottom := len(filterByCategory(available, []string{"下装"}, nil)) > 0
		if !hasTop || !hasBottom {
			chance = 1
		}
	}
	if rng.Float64() > chance {
		return nil
	}
	candidates := filterByCategory(available, []string{"连衣裙", "连体衣"}, nil)
	if len(candidates) == 0 {
		return nil
	}
	scored := make(map[string]float64, len(candidates))
	for _, g := range candidates {
		scored[g.ID] = score(g, season, target, date, excluded, rng)
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		return scored[candidates[i].ID] > scored[candidates[j].ID]
	})
	chosen := candidates[0]
	return &chosen
}

func planSlots(occasion string, target float64, hasOnePiece bool) []slot {
	needsOuter := target >= 3.2
	needsShoes := occasion != "睡觉"
	switch occasion {
	case "睡觉":
		slots := []slot{{label: "睡衣", categories: []string{"睡衣", "连体衣"}}}
		if target >= 2.6 {
			slots = append(slots, slot{label: "袜子", categories: []string{"鞋袜"}, optional: true})
		}
		return slots
	case "居家":
		slots := make([]slot, 0, 4)
		if !hasOnePiece {
			slots = append(slots,
				slot{label: "上装", categories: []string{"上装"}},
				slot{label: "下装", categories: []string{"下装"}},
			)
		}
		if needsOuter {
			slots = append(slots, slot{label: "外套", categories: []string{"外套"}, optional: true})
		}
		if target >= 3.6 {
			slots = append(slots, slot{label: "袜子", categories: []string{"鞋袜"}, optional: true})
		}
		return slots
	case "运动":
		slots := make([]slot, 0, 4)
		if !hasOnePiece {
			slots = append(slots,
				slot{label: "上装", categories: []string{"上装"}},
				slot{label: "下装", categories: []string{"下装"}},
			)
		}
		slots = append(slots, slot{label: "鞋袜", categories: []string{"鞋袜"}, optional: true})
		if needsOuter {
			slots = append(slots, slot{label: "外套", categories: []string{"外套"}, optional: true})
		}
		return slots
	default: // 外出 / 聚会
		slots := make([]slot, 0, 5)
		if !hasOnePiece {
			slots = append(slots,
				slot{label: "上装", categories: []string{"上装"}},
				slot{label: "下装", categories: []string{"下装"}},
			)
		}
		if needsOuter {
			slots = append(slots, slot{label: "外套", categories: []string{"外套"}, optional: true})
		}
		if needsShoes {
			slots = append(slots, slot{label: "鞋袜", categories: []string{"鞋袜"}, optional: true})
		}
		// 夏天配遮阳帽，冷天配针织帽；没有配饰时这个槽位自然为空。
		if p := target; p >= 3.4 || p <= 1.5 {
			slots = append(slots, slot{label: "配饰", categories: []string{"配饰"}, optional: true})
		}
		return slots
	}
}

func filterByCategory(garments []models.Garment, categories []string, used map[string]bool) []models.Garment {
	allowed := make(map[string]bool, len(categories))
	for _, c := range categories {
		allowed[c] = true
	}
	result := make([]models.Garment, 0, len(garments))
	for _, g := range garments {
		if allowed[g.Category] && (used == nil || !used[g.ID]) {
			result = append(result, g)
		}
	}
	return result
}

func colorCoherence(candidate models.Garment, selected []models.Garment) bool {
	if len(selected) == 0 || candidate.Color == "" {
		return false
	}
	family := colorFamily(candidate.Color)
	for _, item := range selected {
		if family != "" && family == colorFamily(item.Color) {
			return true
		}
	}
	return family == "neutral"
}

func colorFamily(color string) string {
	for _, token := range []string{"白", "米", "奶油", "灰", "黑", "燕麦", "卡其", "棕", "咖"} {
		if strings.Contains(color, token) {
			return "neutral"
		}
	}
	for key, tokens := range map[string][]string{"blue": {"蓝", "青"}, "red": {"红", "粉", "紫"}, "green": {"绿"}, "yellow": {"黄", "橙"}} {
		for _, token := range tokens {
			if strings.Contains(color, token) {
				return key
			}
		}
	}
	return ""
}

func styleCoherence(candidate models.Garment, selected []models.Garment) bool {
	for _, item := range selected {
		if candidate.Fit != "" && item.Fit != "" && candidate.Fit == item.Fit {
			return true
		}
		if candidate.Pattern != "" && item.Pattern != "" && (candidate.Pattern == item.Pattern || candidate.Pattern == "纯色" || item.Pattern == "纯色") {
			return true
		}
	}
	return false
}

func sizeFit(size string, height float64) float64 {
	values := regexp.MustCompile(`[0-9]+(?:\.[0-9]+)?`).FindAllString(size, -1)
	if len(values) == 0 {
		return 0
	}
	cm, err := strconv.ParseFloat(values[0], 64)
	if err != nil || cm < 40 || cm > 180 {
		return 0
	}
	diff := cm - height
	switch {
	case diff >= 0 && diff <= 10:
		return 14
	case diff > 10 && diff <= 20:
		return 5
	case diff < 0 && diff >= -5:
		return -8
	default:
		return -18
	}
}

func score(g models.Garment, season string, target float64, date string, excluded map[string]bool, rng *rand.Rand) float64 {
	s := 50.0
	switch {
	case g.Season == season:
		s += 34
	case g.Season == "四季":
		s += 18
	default:
		s -= 14
	}
	diff := math.Abs(float64(g.Warmth) - target)
	// 线性 + 二次惩罚：轻微温差可以接受，差两三级会明显掉分。
	s -= diff*28 + diff*diff*6
	if g.Favorite {
		s += 14
	}
	// Attribute-fit bonuses are intentionally modest: incomplete garment metadata should not dominate weather fit.
	if g.Pattern == "纯色" || g.Fit == "合身" {
		s += 2
	}
	if excluded[g.ID] {
		s -= 200
	}
	if g.LastWorn == nil {
		s += 12
	} else if days, ok := daysSince(*g.LastWorn, date); ok {
		switch {
		case days <= 3:
			s -= 60
		case days <= 7:
			s -= 40
		case days <= 14:
			s -= 18
		case days <= 30:
			s -= 5
		default:
			s += 5
		}
	}
	s += rng.Float64() * 14
	return s
}

func daysSince(last, date string) (int, bool) {
	l, err := time.Parse("2006-01-02", last)
	if err != nil {
		return 0, false
	}
	d, err := time.Parse("2006-01-02", date)
	if err != nil {
		d = time.Now()
	}
	return int(d.Sub(l).Hours() / 24), true
}

func averageWarmth(items []models.Garment) int {
	if len(items) == 0 {
		return 0
	}
	sum := 0
	for _, g := range items {
		sum += g.Warmth
	}
	avg := float64(sum) / float64(len(items))
	return int(math.Round(avg))
}

func titleFor(occasion string, onePiece *models.Garment, rng *rand.Rand) string {
	if onePiece != nil && onePiece.Category == "连衣裙" {
		options := []string{"转个圈圈的小裙子", "今天是裙子心情", "轻轻飘起来的一套"}
		return options[rng.Intn(len(options))]
	}
	options := map[string][]string{
		"居家": {"在家也要软乎乎", "窗边晒太阳的一套", "舒服到不想脱"},
		"外出": {"去公园撒欢的一套", "清爽出门配置", "今天也要到处看看"},
		"睡觉": {"软绵绵的睡眠时光", "晚安小云朵", "做个甜甜的梦"},
		"运动": {"跑跑跳跳不怕摔", "放电专用套装", "动起来最舒服"},
		"聚会": {"今天是小主角", "见小朋友要体面", "带着小礼物出门啦"},
	}
	list := options[occasion]
	if len(list) == 0 {
		list = options["外出"]
	}
	return list[rng.Intn(len(list))]
}

func summaryFor(p Params) string {
	warmth := map[string]string{
		"晴":  "阳光刚刚好",
		"多云": "云朵软软的",
		"雨":  "听雨滴的声音",
		"雪":  "雪天要裹紧一点",
	}
	occasion := map[string]string{
		"居家": "适合在家慢慢玩",
		"外出": "适合出门走走",
		"睡觉": "睡前换上最舒服的",
		"运动": "适合大动作玩耍",
		"聚会": "适合拍照留念",
	}
	parts := []string{fmt.Sprintf("%d°C", p.Temperature)}
	if w, ok := warmth[p.Weather]; ok {
		parts = append(parts, w)
	}
	if o, ok := occasion[p.Occasion]; ok {
		parts = append(parts, o)
	}
	return strings.Join(parts, " · ")
}

func tipsFor(p Params, season string, target float64, items []models.Garment) []string {
	tips := make([]string, 0, 4)
	switch {
	case p.Temperature >= 28:
		tips = append(tips, "天气偏热，优先透气纯棉，出门记得防晒和补水。")
	case p.Temperature >= 24:
		tips = append(tips, "体感舒适，包里备一件薄外套应对空调房。")
	case p.Temperature >= 17:
		tips = append(tips, "早晚有温差，试试洋葱式穿法，热了就脱一层。")
	case p.Temperature >= 10:
		tips = append(tips, "加一件针织开衫或卫衣，注意小肚子保暖。")
	default:
		tips = append(tips, "穿厚外套和长袜，出门戴帽子，回室内及时减衣。")
	}
	if p.Weather == "雨" {
		tips = append(tips, "雨天路面滑，鞋底选防滑的，再带一把小伞。")
	}
	if p.Weather == "雪" {
		tips = append(tips, "雪天手脚最容易凉，手套和厚袜子别忘。")
	}
	if p.Occasion == "睡觉" {
		tips = append(tips, "睡衣选无骨缝、标签在外侧，睡前摸一摸后颈判断冷热。")
	}
	if p.Occasion == "聚会" {
		tips = append(tips, "活动前先让宝宝试穿五分钟，确认领口和腰头不勒。")
	}
	if target >= 3.2 && !hasCategory(items, "外套") {
		tips = append(tips, "衣橱里还没有合适的外套，可以补一件薄外套。")
	}
	if !hasCategory(items, "上装") && !hasCategory(items, "连衣裙") && !hasCategory(items, "连体衣") {
		tips = append(tips, "衣橱里还缺一件上装，录入后推荐会更准。")
	}
	if len(tips) > 4 {
		tips = tips[:4]
	}
	return tips
}

func hasCategory(items []models.Garment, category string) bool {
	for _, g := range items {
		if g.Category == category {
			return true
		}
	}
	return false
}

// ParseDate keeps callers honest about the YYYY-MM-DD contract without pulling a
// router-specific validation helper into this package.
func ParseDate(date string) bool {
	if date == "" {
		return true
	}
	_, err := time.Parse("2006-01-02", date)
	return err == nil
}

// ParseTemperature accepts the query-string form and falls back to 22.
func ParseTemperature(raw string) int {
	n, err := strconv.Atoi(raw)
	if err != nil || n < -30 || n > 50 {
		return 22
	}
	return n
}
