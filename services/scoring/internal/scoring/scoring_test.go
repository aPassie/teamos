// tests for the scoring formula and ranking
package scoring

import (
	"testing"
	"time"
)

func TestScoreRanksByEvidenceAndRecency(t *testing.T) {
	now := time.Date(2026, time.May, 30, 8, 0, 0, 0, time.UTC)
	fresh := now.AddDate(0, 0, -2)
	old := now.AddDate(0, -3, 0)

	results := Score([]Item{
		{ID: "low", LinkedResearchCount: 1, NewestResearchDate: &fresh},
		{ID: "high", LinkedResearchCount: 4, NewestResearchDate: &old},
		{ID: "none", LinkedResearchCount: 0, NewestResearchDate: nil},
	}, now)

	if results[0].ID != "high" || results[0].Rank != 1 {
		t.Fatalf("expected high evidence item first, got %#v", results)
	}
	if results[2].ID != "none" || results[2].Score != 0 {
		t.Fatalf("expected unsupported item last with zero score, got %#v", results)
	}
}

func TestScoreCapsEvidenceContribution(t *testing.T) {
	now := time.Date(2026, time.May, 30, 8, 0, 0, 0, time.UTC)
	results := Score([]Item{{ID: "many", LinkedResearchCount: 99}}, now)

	if results[0].Score != 72 {
		t.Fatalf("expected evidence cap score 72, got %v", results[0].Score)
	}
}
