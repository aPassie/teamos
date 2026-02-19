// http server exposing /health and /score for the scoring engine
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/teamos/scoring/internal/scoring"
)

type scoreRequest struct {
	Items []struct {
		ID                  string  `json:"id"`
		LinkedResearchCount int     `json:"linkedResearchCount"`
		NewestResearchDate  *string `json:"newestResearchDate"`
	} `json:"items"`
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "service": "teamos-scoring"})
	})
	mux.HandleFunc("POST /score", handleScore)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	log.Printf("scoring service listening on :%s", port)
	log.Fatal(srv.ListenAndServe())
}

func handleScore(w http.ResponseWriter, r *http.Request) {
	var input scoreRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid json"})
		return
	}

	items := make([]scoring.Item, 0, len(input.Items))
	for _, item := range input.Items {
		parsed := scoring.Item{
			ID:                  item.ID,
			LinkedResearchCount: item.LinkedResearchCount,
		}
		if item.NewestResearchDate != nil {
			date, err := time.Parse(time.DateOnly, *item.NewestResearchDate)
			if err != nil {
				writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid newestResearchDate"})
				return
			}
			parsed.NewestResearchDate = &date
		}
		items = append(items, parsed)
	}

	writeJSON(w, http.StatusOK, map[string]any{"items": scoring.Score(items, time.Now().UTC())})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("content-type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
