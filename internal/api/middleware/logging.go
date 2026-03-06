package middleware

import (
	"context"
	"log"
	"net/http"
	"runtime/debug"
	"time"

	"github.com/google/uuid"
)

// Package middleware — logging.go
//
// Purpose:
//   Provides three cross-cutting middlewares: RequestID, Logger, and Recovery.
//   Also exports the Chain helper to compose them cleanly in routes.go.
//
// TODO(step-10-l1): Define a private responseWriter wrapper that captures the
//   status code written by the downstream handler:
//   type responseWriter struct {
//       http.ResponseWriter
//       statusCode int
//       written    bool
//   }
//   func (rw *responseWriter) WriteHeader(code int) {
//       if !rw.written { rw.statusCode = code; rw.written = true }
//       rw.ResponseWriter.WriteHeader(code)
//   }
//   This is necessary because http.ResponseWriter does not expose the status
//   code after WriteHeader has been called.
//

type responseWriter struct {
	http.ResponseWriter // embedded — promotes Header(), Write(), WriteHeader(), etc.
	statusCode          int
	written             bool
}

func (rw *responseWriter) WriteHeader(code int) {
	if !rw.written {
		rw.statusCode = code
		rw.written = true
	}
	rw.ResponseWriter.WriteHeader(code)
}

func (rw *responseWriter) Write(b []byte) (int, error) {
	if !rw.written {
		rw.statusCode = http.StatusOK
		rw.written = true
	}
	return rw.ResponseWriter.Write(b)
}

type requestIDKey struct {
}

func RequestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.Header.Get("X-Request-ID")
		if id == "" {
			id = uuid.New().String()
		}
		ctx := context.WithValue(r.Context(), requestIDKey{}, id)
		w.Header().Set("X-Request-ID", id)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func Logger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		ww := &responseWriter{ResponseWriter: w}
		next.ServeHTTP(ww, r)

		id := RequestIDFromContext(r.Context())
		status := ww.statusCode
		if status == 0 {
			status = http.StatusOK
		}

		log.Printf("[%s] %s %s status=%d latency=%s", id, r.Method, r.URL.Path, status, time.Since(start))
	})
}

// Recovery middleware:
func Recovery(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Wrap w so we can check if headers were already flushed
		ww, ok := w.(*responseWriter)
		if !ok {
			ww = &responseWriter{ResponseWriter: w}
		}

		defer func() {
			if v := recover(); v != nil {
				log.Printf("PANIC: %v\n%s", v, debug.Stack())

				// If headers were already flushed, we can't change the status code
				if !ww.written {
					ww.Header().Set("Content-Type", "application/json")
					ww.WriteHeader(http.StatusInternalServerError)
					ww.Write([]byte(`{"error":"internal server error"}`))
				}
			}
		}()
		next.ServeHTTP(ww, r)
	})
}

// Chain helper:
func Chain(h http.Handler, middlewares ...func(http.Handler) http.Handler) http.Handler {
	for i := len(middlewares) - 1; i >= 0; i-- {
		h = middlewares[i](h)
	}
	return h
}

// RequestIDFromContext returns the request ID from the context:
func RequestIDFromContext(ctx context.Context) string {
	if id, ok := ctx.Value(requestIDKey{}).(string); ok {
		return id
	}
	return "unknown"
}

// Best Practices:
//   - Keep middleware thin — no business logic. If a middleware does more than
//     one thing it should be split into two.
//   - Log at INFO level for 2xx/3xx, WARN for 4xx, ERROR for 5xx.
//   - Avoid using log.Fatal or os.Exit inside middleware — it bypasses deferred
//     cleanup and makes the server unrecoverable without a restart.
