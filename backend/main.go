package main

import (
	"context"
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
	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
	if err := registerAPI(mux, catalog{db: db, now: time.Now}); err != nil {
		log.Fatal(err)
	}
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

func registerAPI(mux *http.ServeMux, handler catalog) error {
	spec, err := generated.GetSpec()
	if err != nil {
		return err
	}
	validate := middleware.OapiRequestValidatorWithOptions(spec, &middleware.Options{
		ErrorHandlerWithOpts: catalogValidationError,
	})
	generated.HandlerWithOptions(generated.NewStrictHandler(handler, nil), generated.StdHTTPServerOptions{
		BaseRouter:  mux,
		Middlewares: []generated.MiddlewareFunc{validate},
	})
	return nil
}

// The generated router already matched this GET. A disagreement
// with its embedded schema is an internal error, not a missing meeting type.
func catalogValidationError(_ context.Context, err error, w http.ResponseWriter, _ *http.Request, _ middleware.ErrorHandlerOpts) {
	log.Printf("validate catalog request: %v", err)
	response := generated.ListMeetingTypes500JSONResponse{Code: generated.InternalError}
	if err := response.VisitListMeetingTypesResponse(w); err != nil {
		log.Printf("write catalog error: %v", err)
	}
}
