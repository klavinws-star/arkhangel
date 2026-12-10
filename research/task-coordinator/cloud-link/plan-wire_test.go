package main

import (
	"encoding/json"
	"strings"
	"testing"
)

func planFixture(t *testing.T, s string) map[string]any {
	t.Helper()
	var x map[string]any
	if e := json.Unmarshal([]byte(s), &x); e != nil {
		t.Fatal(e)
	}
	return x
}
func TestPlanWire(t *testing.T) {
	id := strings.Repeat("a", 32)
	grant := strings.Repeat("b", 64)
	hash := strings.Repeat("c", 64)
	pin := strings.Repeat("d", 64)
	a := planFixture(t, `{"grantId":"`+grant+`","requestId":"`+id+`","goal":"Verify files","budgetMs":10000,"steps":[{"step":"first","kind":"file-inventory","after":[]}]}`)
	l := &taskLinkQA{grantID: grant, grantHash: hash, rootPin: pin, ownerLedger: true, taskOnly: true}
	if _, e := l.permit("qa_plan_propose", a); e == nil {
		t.Fatal("disabled capability accepted")
	}
	l.planEnabled = true
	if _, e := l.permit("qa_plan_propose", a); e != nil {
		t.Fatal(e)
	}
	a["command"] = "no"
	if _, e := l.permit("qa_plan_propose", a); e == nil {
		t.Fatal("unexpected argument accepted")
	}
	delete(a, "command")
	p := planFixture(t, `{"id":"`+id+`","digest":"`+hash+`","plan":{"id":"`+id+`","goal":"Verify files","budgetMs":10000,"steps":[{"step":"first","kind":"file-inventory","after":[]}]},"resources":[{"kind":"file-inventory","resources":["fs:qa-inventory","inventory:`+hash+`"]}],"status":"pending","expires":100000,"result":null}`)
	if !validPlanResult("qa_plan_propose", p, a) || !l.planBindingOK("qa_plan_propose", p) {
		t.Fatal("valid pending fixture denied")
	}
	if validPlanResult("qa_plan_list", map[string]any{"proposals": []any{p, p}}, nil) {
		t.Fatal("duplicate proposal accepted")
	}
	l.grantHash = grant
	if l.planBindingOK("qa_plan_propose", p) {
		t.Fatal("foreign resource accepted")
	}
	l.grantHash = hash
	taskId := planTaskID(id, "first")
	r := planFixture(t, `{"id":"`+id+`","goal":"Verify files","state":"succeeded","created":1000,"deadline":11000,"stopRequested":false,"approval":{"source":"scoped-owner-confirmed-v1","digest":"`+hash+`","approvedAt":1000},"steps":[{"step":"first","taskId":"`+taskId+`","kind":"file-inventory","after":[],"state":"succeeded","receipt":{"version":1,"taskId":"`+taskId+`","dispatchId":"`+grant+`","backend":"file-inventory","executionStopped":true,"effect":"read-only-inventory","outcome":"normal","configHash":"`+hash+`","rootPin":"`+pin+`","timing":{"spawnMs":1,"spawnToExitMs":2},"files":[{"name":"README.md","bytes":10,"sha256":"`+grant+`"}]}}]}`)
	p["status"] = "approved"
	p["result"] = r
	if !validPlanResult("qa_plan_propose", p, a) || !l.planBindingOK("qa_plan_propose", p) {
		t.Fatal("valid approved fixture denied")
	}
	receipt := r["steps"].([]any)[0].(map[string]any)["receipt"].(map[string]any)
	receipt["rootPin"] = grant
	if l.planBindingOK("qa_plan_propose", p) {
		t.Fatal("wrong root proof accepted")
	}
	receipt["rootPin"] = pin
	receipt["secret"] = "unexpected"
	if validPlanResult("qa_plan_propose", p, a) {
		t.Fatal("unexpected receipt field accepted")
	}
	delete(receipt, "secret")
	receipt["executionStopped"] = false
	if validPlanResult("qa_plan_propose", p, a) {
		t.Fatal("missing stop proof accepted")
	}
	receipt["executionStopped"] = true
	p["status"] = "pending"
	if validPlanResult("qa_plan_propose", p, a) {
		t.Fatal("unapproved result accepted")
	}
}
