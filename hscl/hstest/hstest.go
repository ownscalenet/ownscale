// Package hstest serves real and fake headscale APIs on unix sockets, the way
// ownscale reaches its in-process headscale instances.
package hstest

import (
	"net"
	"net/http"
	"os"
	"path/filepath"
	"testing"
)

// TempDir is t.TempDir, but short enough to hold headscale unix sockets:
// their paths are limited to 108 bytes, and t.TempDir embeds the (possibly
// long) test name under a TMPDIR that can be long too, as in nix develop.
func TempDir(t testing.TB) string {
	t.Helper()
	dir, err := os.MkdirTemp("", "hs")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(dir) })
	return dir
}

// Socket serves h on a temporary unix socket until the test ends and
// returns the socket's path, for hscl.NewUnix.
func Socket(t testing.TB, h http.Handler) string {
	t.Helper()
	sock := filepath.Join(TempDir(t), "hs.sock")
	ln, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: h}
	go srv.Serve(ln) //nolint:errcheck // returns http.ErrServerClosed on cleanup
	t.Cleanup(func() { srv.Close() })
	return sock
}
