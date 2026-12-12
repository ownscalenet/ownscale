package hstest

import (
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"time"

	clientv0 "github.com/juanfont/headscale/gen/client/headscale/v0"
)

// Answer writes v, a type of headscale's API v0, as the API answers it,
// with status. The v0 client refuses an answer missing a member the API
// requires, so every one is filled: a nil list or map as empty, and an unset
// nullable as null. A fake then sets only what its test reads.
func Answer(w http.ResponseWriter, status int, v any) {
	write(w, status, "application/json", v)
}

// Problem writes headscale's API v0 refusal of a request, with code.
func Problem(w http.ResponseWriter, status int, code clientv0.ProblemCode, detail string) {
	write(w, status, "application/problem+json", clientv0.Problem{Status: int64(status), Code: code, Detail: detail})
}

func write(w http.ResponseWriter, status int, contentType string, v any) {
	p := reflect.New(reflect.TypeOf(v))
	p.Elem().Set(reflect.ValueOf(v))
	complete(p.Elem())
	body, err := json.Marshal(p.Interface())
	if err != nil {
		panic(err)
	}
	w.Header().Set("Content-Type", contentType)
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

// complete fills v as Answer describes.
func complete(v reflect.Value) {
	switch v.Kind() {
	case reflect.Pointer:
		if !v.IsNil() {
			complete(v.Elem())
		}
	case reflect.Struct:
		if v.Type() == reflect.TypeFor[time.Time]() {
			return
		}
		for _, f := range v.Fields() {
			if f.CanSet() {
				complete(f)
			}
		}
	case reflect.Slice:
		if v.IsNil() {
			v.Set(reflect.MakeSlice(v.Type(), 0, 0))
			return
		}
		for i := range v.Len() {
			complete(v.Index(i))
		}
	case reflect.Map:
		if !isNullable(v.Type()) {
			if v.IsNil() {
				v.Set(reflect.MakeMap(v.Type()))
			}
			return
		}
		// A nullable is a map from whether it is set to its value.
		m := reflect.MakeMap(v.Type())
		if val := v.MapIndex(reflect.ValueOf(true)); val.IsValid() {
			c := reflect.New(val.Type()).Elem()
			c.Set(val)
			complete(c)
			m.SetMapIndex(reflect.ValueOf(true), c)
		} else {
			m.SetMapIndex(reflect.ValueOf(false), reflect.Zero(v.Type().Elem()))
		}
		v.Set(m)
	}
}

func isNullable(t reflect.Type) bool {
	return t.Key().Kind() == reflect.Bool && strings.HasPrefix(t.Name(), "Nullable[")
}
