// Command iqos-gate serves the IQOS gate page on localhost for Chrome (WebHID needs a secure context).
package main

import (
	"embed"
	"flag"
	"io/fs"
	"log"
	"net/http"
)

//go:embed web/index.html web/protocol.js web/gate.js
var files embed.FS

func main() {
	addr := flag.String("addr", "127.0.0.1:8766", "listen address (keep it on localhost)")
	flag.Parse()
	root, err := fs.Sub(files, "web")
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("open http://%s in Chrome", *addr)
	log.Fatal(http.ListenAndServe(*addr, http.FileServerFS(root)))
}
