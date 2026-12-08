package logging

import (
	"bytes"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

func TestStartOTLP(t *testing.T) {
	var (
		mu     sync.Mutex
		bodies []byte
		paths  []string
	)
	collector := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		mu.Lock()
		bodies = append(bodies, body...)
		paths = append(paths, r.URL.Path)
		mu.Unlock()
	}))
	t.Cleanup(collector.Close)
	t.Setenv("OTEL_EXPORTER_OTLP_ENDPOINT", collector.URL)
	t.Setenv("OTEL_EXPORTER_OTLP_LOGS_ENDPOINT", "")

	base := slog.New(slog.NewJSONHandler(io.Discard, &slog.HandlerOptions{Level: slog.LevelInfo}))
	logger, shutdown, err := StartOTLP(t.Context(), base)
	if err != nil {
		t.Fatalf("StartOTLP: %v", err)
	}
	logger.With("org", "aaaa").Warn("exported warning")
	logger.Debug("dropped debug")
	if err := shutdown(t.Context()); err != nil {
		t.Fatalf("shutdown: %v", err)
	}

	mu.Lock()
	defer mu.Unlock()
	for _, p := range paths {
		if p != "/v1/logs" {
			t.Errorf("collector got path %q, want /v1/logs", p)
		}
	}
	for _, tt := range []struct {
		text string
		want bool
	}{
		{"exported warning", true},
		{"aaaa", true},
		{"ownscale", true}, // service.name
		{"dropped debug", false},
	} {
		if got := bytes.Contains(bodies, []byte(tt.text)); got != tt.want {
			t.Errorf("exported records contain %q = %v, want %v", tt.text, got, tt.want)
		}
	}
}

func TestStartOTLPDisabled(t *testing.T) {
	t.Setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "")
	t.Setenv("OTEL_EXPORTER_OTLP_LOGS_ENDPOINT", "")

	base := slog.New(slog.DiscardHandler)
	logger, shutdown, err := StartOTLP(t.Context(), base)
	if err != nil {
		t.Fatalf("StartOTLP: %v", err)
	}
	if logger != base {
		t.Error("StartOTLP without an endpoint returned a new logger, want the given one")
	}
	if err := shutdown(t.Context()); err != nil {
		t.Errorf("shutdown: %v", err)
	}
}
