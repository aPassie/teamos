// opportunity score = capped linked-research evidence + recency, ranked highest first
package scoring

import (
	"math"
	"sort"
	"time"
)

type Item struct {
	ID                  string     `json:"id"`
	LinkedResearchCount int        `json:"linkedResearchCount"`
	NewestResearchDate  *time.Time `json:"newestResearchDate"`
}

type Result struct {
	ID    string  `json:"id"`
	Score float64 `json:"score"`
	Rank  int     `json:"rank"`
}

func Score(items []Item, now time.Time) []Result {
	results := make([]Result, 0, len(items))
	for _, item := range items {
		evidence := math.Min(float64(item.LinkedResearchCount)*18, 72)
		recency := 0.0
		if item.NewestResearchDate != nil {
			ageDays := now.Sub(*item.NewestResearchDate).Hours() / 24
			recency = math.Max(0, 28-ageDays)
		}
		results = append(results, Result{
			ID:    item.ID,
			Score: math.Round((evidence+recency)*10) / 10,
		})
	}

	sort.SliceStable(results, func(i, j int) bool {
		if results[i].Score == results[j].Score {
			return results[i].ID < results[j].ID
		}
		return results[i].Score > results[j].Score
	})

	for i := range results {
		results[i].Rank = i + 1
	}
	return results
}
