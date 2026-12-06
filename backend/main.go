package main

import (
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP listen address")
	dir := flag.String("dir", "frontend/dist", "directory containing the built frontend")
	flag.Parse()

	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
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
