package main

// Bounded owner-ledger plan protocol; no approval or execution parameters.
import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"reflect"
	"regexp"
	"strings"
	"unicode/utf16"
)

var planStepKey = regexp.MustCompile("^[a-z][a-z0-9-]{0,23}$")

func planObject(x any, keys ...string) (map[string]any, bool) {
	m, ok := x.(map[string]any)
	if !ok || len(m) != len(keys) {
		return nil, false
	}
	for _, k := range keys {
		if _, ok := m[k]; !ok {
			return nil, false
		}
	}
	return m, true
}
func planString(x any, max int) bool {
	s, ok := x.(string)
	return ok && len(utf16.Encode([]rune(s))) <= max && strings.TrimSpace(s) != ""
}
func planHex(x any, n int) bool {
	s, ok := x.(string)
	if !ok {
		return false
	}
	if n == 32 {
		return taskHex32.MatchString(s)
	}
	return taskHex64.MatchString(s)
}
func planInt(x any, min, max float64) bool {
	n, ok := x.(float64)
	return ok && n >= min && n <= max && n == float64(int64(n))
}
func planEnum(x any, opts ...string) bool {
	s, ok := x.(string)
	if !ok {
		return false
	}
	for _, o := range opts {
		if s == o {
			return true
		}
	}
	return false
}
func validPlanBody(goal, budget, steps any) bool {
	if !planString(goal, 240) || !planInt(budget, 10000, 120000) {
		return false
	}
	rows, ok := steps.([]any)
	if !ok || len(rows) < 1 || len(rows) > 6 {
		return false
	}
	seen := map[string]bool{}
	for _, x := range rows {
		s, ok := planObject(x, "step", "kind", "after")
		if !ok {
			return false
		}
		k, ok := s["step"].(string)
		if !ok || !planStepKey.MatchString(k) || seen[k] || !planEnum(s["kind"], "file-inventory", "app-review") {
			return false
		}
		a, ok := s["after"].([]any)
		if !ok || len(a) > 5 {
			return false
		}
		deps := map[string]bool{}
		for _, d := range a {
			n, ok := d.(string)
			if !ok || !seen[n] || deps[n] {
				return false
			}
			deps[n] = true
		}
		seen[k] = true
	}
	return true
}
func validPlanArgs(name string, a map[string]any) bool {
	if name == "qa_plan_list" {
		_, ok := planObject(a, "grantId")
		return ok
	}
	_, ok := planObject(a, "grantId", "requestId", "goal", "budgetMs", "steps")
	if !ok || !planHex(a["requestId"], 32) || !validPlanBody(a["goal"], a["budgetMs"], a["steps"]) {
		return false
	}
	b, e := json.Marshal(map[string]any{"action": "plan_propose", "requestId": a["requestId"], "goal": a["goal"], "budgetMs": a["budgetMs"], "steps": a["steps"]})
	return e == nil && len(b) <= 2048
}
func planTaskID(id, step string) string {
	b, _ := json.Marshal([]string{"owner-plan-v1", id, step})
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}
func validPlanReceipt(x any, id, kind, state string) bool {
	if x == nil {
		return state != "succeeded"
	}
	r, ok := x.(map[string]any)
	if !ok || r["taskId"] != id || r["backend"] != kind || r["executionStopped"] != true || !planHex(r["dispatchId"], 64) || !planInt(r["version"], 1, 1) {
		return false
	}
	keys := []string{"version", "taskId", "dispatchId", "backend", "executionStopped", "effect", "outcome"}
	if kind == "file-inventory" {
		keys = append(keys, "configHash", "rootPin", "timing")
		if state == "cancelled" {
			keys = append(keys, "proof")
		} else {
			keys = append(keys, "files")
		}
		timing, ok := planObject(r["timing"], "spawnMs", "spawnToExitMs")
		if !ok || !planInt(timing["spawnMs"], 0, 9007199254740991) || !planInt(timing["spawnToExitMs"], 0, 9007199254740991) {
			return false
		}
	} else if state != "cancelled" {
		keys = append(keys, "spec", "checks")
	}
	if _, ok := planObject(r, keys...); !ok {
		return false
	}
	if state == "cancelled" {
		if r["outcome"] != "cancelled" {
			return false
		}
		if kind == "app-review" {
			return r["effect"] == "app-review-discarded"
		}
		proof, ok := planObject(r["proof"], "guardProtocol", "treeEmpty", "rootExited", "activeBefore", "filesRead")
		return r["effect"] == "read-only-inventory-discarded" && ok && planInt(proof["guardProtocol"], 2, 2) && proof["treeEmpty"] == true && proof["rootExited"] == true && planInt(proof["activeBefore"], 1, 4294967295) && planInt(proof["filesRead"], 0, 4)
	}
	if state != "succeeded" || r["outcome"] != "normal" {
		return false
	}
	if kind == "file-inventory" {
		files, ok := r["files"].([]any)
		if r["effect"] != "read-only-inventory" || !planHex(r["rootPin"], 64) || !planHex(r["configHash"], 64) || !ok || len(files) < 1 || len(files) > 4 {
			return false
		}
		seen := map[string]bool{}
		for _, x := range files {
			f, ok := planObject(x, "name", "bytes", "sha256")
			if !ok || !planString(f["name"], 128) || !planInt(f["bytes"], 0, 16777216) || !planHex(f["sha256"], 64) {
				return false
			}
			n := strings.ToLower(f["name"].(string))
			if seen[n] {
				return false
			}
			seen[n] = true
		}
		return true
	}
	checks, ok := r["checks"].([]any)
	if r["effect"] != "app-review-observed" || !ok || len(checks) != 10 {
		return false
	}
	ids := []string{"unauthorized-read-denied", "initial-actions-disabled", "owner-connected-readback", "profiles-rendered", "desktop-no-overflow", "mobile-no-overflow", "session-input-labelled", "keyboard-focus-visible", "no-page-errors", "read-only-network"}
	for i, x := range checks {
		c, ok := planObject(x, "id", "pass", "detail")
		if !ok || c["id"] != ids[i] || !planString(c["detail"], 200) {
			return false
		}
		if _, ok := c["pass"].(bool); !ok {
			return false
		}
	}
	spec, ok := planObject(r["spec"], "profileHash", "sourceCommit", "guidance", "assetsHash", "binding")
	if !ok || !planHex(spec["profileHash"], 64) || !planHex(spec["binding"], 64) || !planHex(spec["assetsHash"], 64) {
		return false
	}
	commit, ok := spec["sourceCommit"].(string)
	if !ok || !regexp.MustCompile("^[a-f0-9]{40}$").MatchString(commit) {
		return false
	}
	guidance, ok := spec["guidance"].([]any)
	names := []string{"SKILL.md", "references/workflow.md", "references/evaluation.md"}
	if !ok || len(guidance) != 3 {
		return false
	}
	for i, x := range guidance {
		g, ok := planObject(x, "name", "sha256")
		if !ok || g["name"] != names[i] || !planHex(g["sha256"], 64) {
			return false
		}
	}
	b, e := json.Marshal([]any{spec["profileHash"], spec["sourceCommit"], guidance, spec["assetsHash"]})
	sum := sha256.Sum256(b)
	return e == nil && spec["binding"] == hex.EncodeToString(sum[:])
}
func validPlanProposal(x any, a map[string]any) bool {
	p, ok := planObject(x, "id", "digest", "plan", "resources", "status", "expires", "result")
	if !ok || !planHex(p["id"], 32) || !planHex(p["digest"], 64) || !planInt(p["expires"], 1, 9007199254740991) || !planEnum(p["status"], "pending", "approved", "rejected", "revoked", "expired") {
		return false
	}
	plan, ok := planObject(p["plan"], "id", "goal", "budgetMs", "steps")
	if !ok || plan["id"] != p["id"] || !validPlanBody(plan["goal"], plan["budgetMs"], plan["steps"]) {
		return false
	}
	if a != nil && (!reflect.DeepEqual(plan["goal"], a["goal"]) || !reflect.DeepEqual(plan["budgetMs"], a["budgetMs"]) || !reflect.DeepEqual(plan["steps"], a["steps"])) {
		return false
	}
	steps := plan["steps"].([]any)
	resources, ok := p["resources"].([]any)
	if !ok || len(resources) != len(steps) {
		return false
	}
	for i, x := range resources {
		r, ok := planObject(x, "kind", "resources")
		s := steps[i].(map[string]any)
		if !ok || r["kind"] != s["kind"] {
			return false
		}
		keys, ok := r["resources"].([]any)
		if !ok || len(keys) < 1 || len(keys) > 16 {
			return false
		}
		if len(keys) != 2 {
			return false
		}
		k, ok := keys[0].(string)
		if !ok {
			return false
		}
		k2, ok := keys[1].(string)
		if !ok {
			return false
		}
		if s["kind"] == "file-inventory" {
			if k != "fs:qa-inventory" || !strings.HasPrefix(k2, "inventory:") || !taskHex64.MatchString(strings.TrimPrefix(k2, "inventory:")) {
				return false
			}
		} else if !strings.HasPrefix(k, "app-review:") || !taskHex64.MatchString(strings.TrimPrefix(k, "app-review:")) || k2 != "browser:offline" {
			return false
		}
	}
	if p["status"] != "approved" {
		return p["result"] == nil
	}
	r, ok := planObject(p["result"], "id", "goal", "state", "created", "deadline", "stopRequested", "approval", "steps")
	if !ok || r["id"] != p["id"] || r["goal"] != plan["goal"] || !planEnum(r["state"], "requires_review", "succeeded", "cancelled", "failed", "incomplete", "stopping", "budget_exhausted", "running", "queued") || !planInt(r["created"], 1, 9007199254740991) || !planInt(r["deadline"], 1, 9007199254740991) || r["deadline"].(float64)-r["created"].(float64) != plan["budgetMs"].(float64) {
		return false
	}
	if _, ok := r["stopRequested"].(bool); !ok {
		return false
	}
	ap, ok := planObject(r["approval"], "source", "digest", "approvedAt")
	if !ok || ap["source"] != "scoped-owner-confirmed-v1" || ap["digest"] != p["digest"] || ap["approvedAt"] != r["created"] {
		return false
	}
	rows, ok := r["steps"].([]any)
	if !ok || len(rows) != len(steps) {
		return false
	}
	for i, x := range rows {
		s := steps[i].(map[string]any)
		t, ok := planObject(x, "step", "taskId", "kind", "state", "after", "receipt")
		if !ok || t["step"] != s["step"] || t["kind"] != s["kind"] || !reflect.DeepEqual(t["after"], s["after"]) || t["taskId"] != planTaskID(p["id"].(string), s["step"].(string)) || !planEnum(t["state"], "queued", "running", "cancel_requested", "uncertain", "succeeded", "failed", "cancelled") {
			return false
		}
		if !validPlanReceipt(t["receipt"], t["taskId"].(string), t["kind"].(string), t["state"].(string)) {
			return false
		}
		if r["state"] == "succeeded" && (t["state"] != "succeeded" || t["receipt"] == nil) {
			return false
		}
		if t["receipt"] != nil {
			receipt := t["receipt"].(map[string]any)
			keys := resources[i].(map[string]any)["resources"].([]any)
			if t["kind"] == "file-inventory" {
				if !planHex(receipt["rootPin"], 64) || !planHex(receipt["configHash"], 64) || keys[1] != "inventory:"+receipt["configHash"].(string) {
					return false
				}
			} else if t["state"] == "succeeded" {
				spec := receipt["spec"].(map[string]any)
				if keys[0] != "app-review:"+spec["binding"].(string) {
					return false
				}
				if r["state"] == "succeeded" {
					for _, c := range receipt["checks"].([]any) {
						if c.(map[string]any)["pass"] != true {
							return false
						}
					}
				}
			}
		}
	}
	return true
}
func validPlanResult(name string, v, a map[string]any) bool {
	b, e := json.Marshal(v)
	if e != nil || len(b) > 262144 {
		return false
	}
	if name == "qa_plan_propose" {
		return validPlanProposal(v, a)
	}
	m, ok := planObject(v, "proposals")
	if !ok {
		return false
	}
	rows, ok := m["proposals"].([]any)
	if !ok || len(rows) > 8 {
		return false
	}
	ids := map[string]bool{}
	for _, r := range rows {
		if !validPlanProposal(r, nil) {
			return false
		}
		id := r.(map[string]any)["id"].(string)
		if ids[id] {
			return false
		}
		ids[id] = true
	}
	return true
}

func (l *taskLinkQA) planBindingOK(name string, v map[string]any) bool {
	rows := []any{v}
	if name == "qa_plan_list" {
		rows = v["proposals"].([]any)
	}
	for _, x := range rows {
		p := x.(map[string]any)
		for _, x := range p["resources"].([]any) {
			r := x.(map[string]any)
			if r["kind"] == "file-inventory" && r["resources"].([]any)[1] != "inventory:"+l.grantHash {
				return false
			}
		}
		if p["result"] != nil {
			for _, x := range p["result"].(map[string]any)["steps"].([]any) {
				s := x.(map[string]any)
				if s["kind"] == "file-inventory" && s["receipt"] != nil {
					r := s["receipt"].(map[string]any)
					if r["rootPin"] != l.rootPin || r["configHash"] != l.grantHash {
						return false
					}
				}
			}
		}
	}
	return true
}
