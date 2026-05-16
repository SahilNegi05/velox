package middleware

import "net/http"

const defaultMaxBodyBytes = 1 << 20 // 1 MiB

// MaxBody wraps the request body with http.MaxBytesReader for every request.
func MaxBody(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Body != nil {
			r.Body = http.MaxBytesReader(w, r.Body, defaultMaxBodyBytes)
		}
		next.ServeHTTP(w, r)
	})
}
