package server

import (
	"log/slog"
	"net/http"
	"time"
)

// statusRecorder wraps an http.ResponseWriter to capture the status code
// written by the wrapped handler, defaulting to 200 OK if WriteHeader is
// never called explicitly (matching net/http's own behavior).
type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

// loggingMiddleware logs one line per HTTP request: method, path, status
// code, remote address, and duration. It also counts the response under kind.
func loggingMiddleware(logger *slog.Logger, kind hostKind, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}

		next.ServeHTTP(rec, r)
		host := kind.String()
		// The console's pages, JS and CSS come from the "/" pattern; everything
		// else is its API. The console's ServeMux sets r.Pattern on this request.
		if kind == hostConsole && r.Pattern != "/" {
			host = "api"
		}
		countResponse(host, rec.status)

		logger.Info("http request",
			"method", r.Method,
			"path", r.URL.Path,
			"status", rec.status,
			"remote_addr", r.RemoteAddr,
			"duration", time.Since(start),
		)
	})
}
