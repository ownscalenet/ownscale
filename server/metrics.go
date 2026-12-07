package server

import (
	"strconv"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

// httpResponses lives in the default registry next to headscale's metrics.
// It has no organization or path label, so its size stays bounded.
var httpResponses = promauto.NewCounterVec(prometheus.CounterOpts{
	Name: "ownscale_http_responses_total",
	Help: "HTTP responses, by what the request's host routes to and status code.",
}, []string{"host", "code"})

func countResponse(kind hostKind, status int) {
	httpResponses.WithLabelValues(kind.String(), strconv.Itoa(status)).Inc()
}
