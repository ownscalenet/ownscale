package metrics

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

var testCounter = promauto.NewCounter(prometheus.CounterOpts{
	Name: "ownscale_metrics_test_total",
	Help: "Counter for TestStart.",
})

func TestStart(t *testing.T) {
	tests := []struct {
		name     string
		endpoint bool
		want     bool
	}{
		{"no endpoint pushes nothing", false, false},
		{"endpoint gets the default registry", true, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var mu sync.Mutex
			var bodies [][]byte
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				b, _ := io.ReadAll(r.Body)
				if r.URL.Path == "/v1/metrics" {
					mu.Lock()
					bodies = append(bodies, b)
					mu.Unlock()
				}
			}))
			t.Cleanup(srv.Close)
			t.Setenv("OTEL_EXPORTER_OTLP_METRICS_ENDPOINT", "")
			t.Setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "")
			if tt.endpoint {
				t.Setenv("OTEL_EXPORTER_OTLP_ENDPOINT", srv.URL)
			}

			testCounter.Inc()
			shutdown, err := Start(context.Background())
			if err != nil {
				t.Fatalf("Start: %v", err)
			}
			if err := shutdown(context.Background()); err != nil {
				t.Fatalf("shutdown: %v", err)
			}

			mu.Lock()
			defer mu.Unlock()
			got := false
			for _, b := range bodies {
				if bytes.Contains(b, []byte("ownscale_metrics_test")) {
					got = true
				}
			}
			if got != tt.want {
				t.Errorf("pushed test counter = %v, want %v (%d pushes)", got, tt.want, len(bodies))
			}
		})
	}
}
