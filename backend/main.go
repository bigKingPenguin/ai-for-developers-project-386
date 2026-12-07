package main

import (
	"database/sql"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/bigKingPenguin/ai-for-developers-project-386/backend/internal/api/generated"
	"github.com/getkin/kin-openapi/openapi3"
	middleware "github.com/oapi-codegen/nethttp-middleware"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP listen address")
	dir := flag.String("dir", "frontend/dist", "directory containing the built frontend")
	flag.Parse()

	dbPath := os.Getenv("BOOKING_DB")
	if dbPath == "" {
		dbPath = "data/calendar.sqlite"
	}
	db, err := openCalendar(dbPath)
	if err != nil {
		log.Fatal(err)
	}
	spec, err := generated.GetSpec()
	if err != nil {
		log.Fatal(err)
	}
	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
	registerAPI(mux, db, spec)
	dist := os.DirFS(*dir)
	serveFile := func(w http.ResponseWriter, r *http.Request, name string) {
		info, err := fs.Stat(dist, name)
		if err != nil || !info.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		http.ServeFileFS(w, r, dist, name)
	}
	servePage := func(w http.ResponseWriter, r *http.Request) {
		serveFile(w, r, "index.html")
	}
	mux.HandleFunc("GET /{$}", servePage)
	mux.HandleFunc("GET /book", servePage)
	mux.HandleFunc("GET /manage", servePage)
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		serveFile(w, r, strings.TrimPrefix(r.URL.Path, "/"))
	})

	server := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	fmt.Printf("Listening on http://%s\n", listener.Addr())
	log.Fatal(server.Serve(listener))
}

func registerAPI(mux *http.ServeMux, db *sql.DB, spec *openapi3.T) {
	validate := middleware.OapiRequestValidatorWithOptions(spec, &middleware.Options{
		ErrorHandlerWithOpts: apiValidationError,
	})
	strict := generated.NewStrictHandlerWithOptions(catalog{db}, nil, generated.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  func(w http.ResponseWriter, _ *http.Request, _ error) { invalidRequest(w) },
		ResponseErrorHandlerFunc: internalError,
	})
	generated.HandlerWithOptions(strict, generated.StdHTTPServerOptions{
		BaseRouter: mux,
		// Последний middleware оборачивает предыдущие: сначала байты, затем схема.
		Middlewares: []generated.MiddlewareFunc{validate, checkPostBody(spec)},
	})
}
