package main

// Candidate integration for the existing Desktop MCP server. This file is
// copied into a separate private Desktop source snapshot, never the live app.
// The owner launches a manager with one scoped lease, then explicitly starts
// this mode with inherited connection metadata. No manager launch or shell.
import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"time"
)

type qaDesktopLink struct {
	endpoint, origin, token, root string
	http                          *http.Client
}

var qaLink *qaDesktopLink
var qaTools = []Tool{
	tool("qa_status", "Read the shared QA Task Manager status.", map[string]any{}),
	tool("qa_tasks", "Read evidence for tasks submitted by this scoped connection.", map[string]any{}),
	tool("qa_inventory", "Queue read-only inventory. Reuse the same optional 32 lowercase hex requestId to reconcile a lost response within this grant.", map[string]any{"requestId": S("Stable request ID: 32 lowercase hexadecimal characters")}),
	tool("qa_cancel", "Request cancellation of a task owned by this connection.", map[string]any{"id": S("Task ID")}, "id"),
	tool("qa_stop", "Revoke this connection and request cancellation of its tasks only.", map[string]any{}),
}

func isQATool(name string) bool {
	for _, t := range qaTools {
		if t.Name == name {
			return true
		}
	}
	return false
}
func initQALink() error {
	origin, token, root := os.Getenv("ARK_QA_LINK_ORIGIN"), os.Getenv("ARK_QA_LINK_TOKEN"), os.Getenv("ARK_QA_LINK_ROOT")
	rootPin := os.Getenv("ARK_QA_LINK_ROOT_PIN")
	expectedGrantHash := os.Getenv("ARK_QA_LINK_GRANT_HASH")
	// Never propagate the capability to descendants of Desktop.
	for _, k := range []string{"ARK_QA_LINK_ORIGIN", "ARK_QA_LINK_TOKEN", "ARK_QA_LINK_ROOT", "ARK_QA_LINK_ROOT_PIN", "ARK_QA_LINK_GRANT_HASH"} {
		_ = os.Unsetenv(k)
	}
	u, e := url.Parse(origin)
	if e != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || u.ForceQuery || u.String() != origin {
		return fmt.Errorf("explicit loopback origin required")
	}
	port, e := strconv.Atoi(u.Port())
	if e != nil || port < 1 || port > 65535 || origin != "http://127.0.0.1:"+strconv.Itoa(port) {
		return fmt.Errorf("explicit loopback port required")
	}
	if !regexp.MustCompile(`^[a-f0-9]{64}$`).MatchString(token) || !regexp.MustCompile(`^[a-f0-9]{64}$`).MatchString(rootPin) || !filepath.IsAbs(root) || filepath.Clean(root) != root {
		return fmt.Errorf("explicit local owner lease required")
	}
	cfg := loadSettings()
	if e = allowed(cfg, "files_read"); e != nil {
		return e
	}
	if _, e = checkedPath(cfg, root); e != nil {
		return e
	}
	tr := &http.Transport{Proxy: nil, DialContext: (&net.Dialer{Timeout: 2 * time.Second}).DialContext, DisableKeepAlives: true, MaxResponseHeaderBytes: 8192}
	qaLink = &qaDesktopLink{origin: origin, endpoint: origin + "/api/client", token: token, root: root, http: &http.Client{Transport: tr, Timeout: 5 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	binding, e := qaLink.call("binding", nil)
	if e != nil || binding["root"] != root || binding["rootPin"] != rootPin {
		qaLink = nil
		return fmt.Errorf("manager workspace binding mismatch")
	}
	grantHash, ok := binding["grantHash"].(string)
	if !ok || !regexp.MustCompile(`^[a-f0-9]{64}$`).MatchString(grantHash) || expectedGrantHash != grantHash {
		qaLink = nil
		return fmt.Errorf("manager grant binding missing")
	}
	// The scoped connection must not inherit normal Desktop shell/input tools.
	tools = append([]Tool(nil), qaTools...)
	return nil
}
func (l *qaDesktopLink) call(action string, a map[string]any) (map[string]any, error) {
	body := map[string]any{"action": action}
	if action == "cancel" {
		id, ok := a["id"].(string)
		if !ok || len(a) != 1 || len(id) < 1 || len(id) > 64 {
			return nil, fmt.Errorf("strict task ID required")
		}
		body["id"] = id
	} else if action == "inventory" && len(a) != 0 {
		id, ok := a["requestId"].(string)
		if !ok || len(a) != 1 || !regexp.MustCompile(`^[a-f0-9]{32}$`).MatchString(id) {
			return nil, fmt.Errorf("strict request ID required")
		}
		body["requestId"] = id
	} else if len(a) != 0 {
		return nil, fmt.Errorf("unexpected arguments")
	}
	raw, _ := json.Marshal(body)
	req, e := http.NewRequest("POST", l.endpoint, bytes.NewReader(raw))
	if e != nil {
		return nil, fmt.Errorf("request unavailable")
	}
	req.Header.Set("Authorization", "Bearer "+l.token)
	req.Header.Set("Origin", l.origin)
	req.Header.Set("Content-Type", "application/json")
	r, e := l.http.Do(req)
	if e != nil {
		return nil, fmt.Errorf("task request unconfirmed; do not retry automatically")
	}
	defer r.Body.Close()
	if r.StatusCode < 200 || r.StatusCode >= 300 {
		return nil, fmt.Errorf("task manager denied request (%d)", r.StatusCode)
	}
	data, e := io.ReadAll(io.LimitReader(r.Body, 2*1024*1024+1))
	if e != nil || len(data) > 2*1024*1024 {
		return nil, fmt.Errorf("task response unconfirmed")
	}
	var v map[string]any
	if json.Unmarshal(data, &v) != nil || v == nil {
		return nil, fmt.Errorf("invalid task response")
	}
	return v, nil
}
func runQATool(cfg Settings, name string, a map[string]any) (map[string]any, error) {
	if qaLink == nil {
		return nil, fmt.Errorf("owner task link unavailable")
	}
	actions := map[string]string{"qa_status": "status", "qa_tasks": "tasks", "qa_inventory": "inventory", "qa_cancel": "cancel", "qa_stop": "stop"}
	action, ok := actions[name]
	if !ok {
		return nil, fmt.Errorf("unknown task action")
	}
	// Stop/cancel are scope-restricted and available even after read revocation.
	if action != "cancel" && action != "stop" {
		if e := allowed(cfg, "files_read"); e != nil {
			return nil, e
		}
		if _, e := checkedPath(cfg, qaLink.root); e != nil {
			return nil, e
		}
	}
	if action == "inventory" {
		if e := allowed(cfg, "processes"); e != nil {
			return nil, e
		}
		if cfg.ConfirmProcess {
			return nil, fmt.Errorf("owner confirmation required; task launch denied")
		}
	}
	return qaLink.call(action, a)
}
