package main

// Candidate only: existing Agent control lane and outcome journal, local owner
// grant, actual Task Manager. No cloud secret or arbitrary path is accepted.
import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var taskHex32 = regexp.MustCompile("^[a-f0-9]{32}$")
var taskHex64 = regexp.MustCompile("^[a-f0-9]{64}$")

type taskLinkQA struct {
	origin, token, grantID, root, rootPin, grantHash string
	http                                             *http.Client
}

func isTaskLinkQA(name string) bool {
	return name == "qa_inventory" || name == "qa_tasks" || name == "qa_cancel"
}
func taskLoopback(raw string) bool {
	u, e := url.Parse(raw)
	if e != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || u.ForceQuery {
		return false
	}
	port, e := strconv.Atoi(u.Port())
	return e == nil && port > 0 && port <= 65535 && raw == "http://127.0.0.1:"+strconv.Itoa(port)
}
func loadTaskLinkQA(w *Worker) (*taskLinkQA, error) {
	keys := []string{"ARK_QA_LINK_ORIGIN", "ARK_QA_LINK_TOKEN", "ARK_QA_LINK_ROOT", "ARK_QA_LINK_ROOT_PIN", "ARK_QA_LINK_GRANT_HASH"}
	vals := make([]string, len(keys))
	for i, k := range keys {
		vals[i] = os.Getenv(k)
		_ = os.Unsetenv(k)
	}
	origin, token, root, pin, hash := vals[0], vals[1], vals[2], vals[3], vals[4]
	if !taskLoopback(w.cfg.ServerURL) || !taskLoopback(origin) || !taskHex64.MatchString(token) || !taskHex64.MatchString(pin) || !taskHex64.MatchString(hash) || w.root == "" || !strings.EqualFold(w.root, root) {
		return nil, errors.New("explicit loopback owner task grant required")
	}
	sum := sha256.Sum256([]byte(token))
	l := &taskLinkQA{origin: origin, token: token, grantID: hex.EncodeToString(sum[:]), root: root, rootPin: pin, grantHash: hash, http: &http.Client{Timeout: 5 * time.Second, Transport: &http.Transport{Proxy: nil, DialContext: (&net.Dialer{Timeout: 2 * time.Second}).DialContext, DisableKeepAlives: true, MaxResponseHeaderBytes: 8192}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	b, e := l.request(ctx, map[string]any{"action": "binding"})
	if e != nil || b["root"] != root || b["rootPin"] != pin || b["grantHash"] != hash {
		return nil, errors.New("owner task binding mismatch")
	}
	return l, nil
}
func (l *taskLinkQA) permit(name string, a map[string]any) (map[string]any, error) {
	if l == nil || a["grantId"] != l.grantID {
		return nil, errors.New("task grant unavailable or stale")
	}
	switch name {
	case "qa_inventory":
		id, ok := a["requestId"].(string)
		if len(a) != 2 || !ok || !taskHex32.MatchString(id) {
			return nil, errors.New("strict inventory request ID required")
		}
	case "qa_tasks":
		if len(a) != 1 {
			return nil, errors.New("unexpected task arguments")
		}
	case "qa_cancel":
		id, ok := a["id"].(string)
		if len(a) != 2 || !ok || !taskHex64.MatchString(id) {
			return nil, errors.New("strict task ID required")
		}
	default:
		return nil, errors.New("task action denied")
	}
	return a, nil
}
func (l *taskLinkQA) request(ctx context.Context, body map[string]any) (map[string]any, error) {
	raw, e := json.Marshal(body)
	if e != nil {
		return nil, e
	}
	req, e := http.NewRequestWithContext(ctx, "POST", l.origin+"/api/client", bytes.NewReader(raw))
	if e != nil {
		return nil, errors.New("task request unavailable")
	}
	req.Header.Set("Authorization", "Bearer "+l.token)
	req.Header.Set("Origin", l.origin)
	req.Header.Set("Content-Type", "application/json")
	r, e := l.http.Do(req)
	if e != nil {
		return nil, errors.New("task request unconfirmed")
	}
	defer r.Body.Close()
	if r.StatusCode != 200 && r.StatusCode != 201 {
		return nil, fmt.Errorf("task request denied (%d)", r.StatusCode)
	}
	data, e := io.ReadAll(io.LimitReader(r.Body, 2*1024*1024+1))
	if e != nil || len(data) > 2*1024*1024 {
		return nil, errors.New("task result unconfirmed")
	}
	var v map[string]any
	if json.Unmarshal(data, &v) != nil || v == nil {
		return nil, errors.New("invalid task result")
	}
	return v, nil
}
func (l *taskLinkQA) call(ctx context.Context, name string, a map[string]any) (any, error) {
	if _, e := l.permit(name, a); e != nil {
		return nil, e
	}
	// Binding is checked on every dispatch. The token is not passed to Relay.
	b, e := l.request(ctx, map[string]any{"action": "binding"})
	if e != nil || b["root"] != l.root || b["rootPin"] != l.rootPin || b["grantHash"] != l.grantHash {
		return nil, errors.New("task grant unconfirmed")
	}
	body := map[string]any{"action": strings.TrimPrefix(name, "qa_")}
	if name == "qa_inventory" {
		body["requestId"] = a["requestId"]
	}
	if name == "qa_cancel" {
		body["id"] = a["id"]
	}
	v, e := l.request(ctx, body)
	if e != nil {
		return nil, e
	}
	out := map[string]any{"grantId": l.grantID}
	switch name {
	case "qa_inventory":
		id, ok := v["id"].(string)
		if !ok || !taskHex64.MatchString(id) {
			return nil, errors.New("invalid enqueue acknowledgement")
		}
		reuse := false
		if x, exists := v["reused"]; exists {
			if x != true {
				return nil, errors.New("invalid reconciliation acknowledgement")
			}
			reuse = true
		}
		out["id"] = id
		out["requestId"] = a["requestId"]
		out["accepted"] = true
		out["reused"] = reuse
	case "qa_tasks":
		rows, ok := v["tasks"].([]any)
		if !ok || len(rows) > 20 {
			return nil, errors.New("invalid scoped tasks")
		}
		for _, row := range rows {
			t, ok := row.(map[string]any)
			if !ok || t["kind"] != "file-inventory" {
				return nil, errors.New("invalid scoped row")
			}
			id, ok := t["id"].(string)
			if !ok || (!taskHex64.MatchString(id) && len(id) != 36) {
				return nil, errors.New("invalid scoped ID")
			}
		}
		out["tasks"] = rows
	case "qa_cancel":
		if v["id"] != a["id"] || !validCancelOutcome(v) {
			return nil, errors.New("cancel acknowledgement absent or inconsistent")
		}
		out["id"] = a["id"]
		out["cancellationRequested"] = v["cancellationRequested"]
		out["state"] = v["state"]
		out["outcome"] = v["outcome"]
	}
	encoded, e := json.Marshal(out)
	if e != nil {
		return nil, e
	}
	return map[string]any{"jsonrpc": "2.0", "id": 1, "result": map[string]any{"isError": false, "content": []any{map[string]any{"type": "text", "text": string(encoded)}}}}, nil
}

// A structured acknowledgement reports only the cancellation request, never
// claims that a running process stopped or an unknown result is resolved.
func validCancelOutcome(v map[string]any) bool {
	state, ok := v["state"].(string)
	if !ok {
		return false
	}
	outcome, ok := v["outcome"].(string)
	if !ok {
		return false
	}
	requested, ok := v["cancellationRequested"].(bool)
	if !ok {
		return false
	}
	if requested {
		return outcome == "requested" && (state == "cancelled" || state == "cancel_requested")
	}
	switch outcome {
	case "already_finished":
		return state == "succeeded" || state == "failed"
	case "already_cancelled":
		return state == "cancelled"
	case "already_requested":
		return state == "cancel_requested"
	case "requires_review":
		return state == "running" || state == "cancel_requested" || state == "uncertain"
	}
	return false
}
