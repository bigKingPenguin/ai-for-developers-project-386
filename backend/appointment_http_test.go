package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func appointmentServer(t *testing.T, path string) (*sql.DB, *httptest.Server) {
	t.Helper()
	db, err := openCalendar(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	now := func() time.Time { return time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC) }
	mux := http.NewServeMux()
	if err := registerAPI(mux, catalog{db: db, now: now}); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	return db, server
}

func appointmentFixture(t *testing.T) (*sql.DB, *httptest.Server) {
	t.Helper()
	db, server := appointmentServer(t, filepath.Join(t.TempDir(), "calendar.sqlite"))
	seedAppointmentTypes(t, db)
	return db, server
}

func seedAppointmentTypes(t *testing.T, db *sql.DB) {
	t.Helper()
	_, err := db.Exec(`INSERT INTO meeting_types
		(id, title, description, duration_minutes, title_key, description_key, created_at) VALUES
		('a','Тип','Час',60,'тип','час',1), ('b','Тип','Полчаса',30,'тип','полчаса',2)`)
	if err != nil {
		t.Fatal(err)
	}
}

func appointmentBody(typeID, date, start string) string {
	return fmt.Sprintf(`{"meetingTypeId":%q,"date":%q,"start":%q,"guestName":" Анна ","guestEmail":" anna+work@example.org "}`, typeID, date, start)
}

type appointmentReply struct {
	status int
	body   map[string]any
}

func postAppointment(client *http.Client, url, mediaType string, body io.Reader) (appointmentReply, error) {
	req, err := http.NewRequest(http.MethodPost, url+"/api/appointments", body)
	if err != nil {
		return appointmentReply{}, err
	}
	if mediaType != "" {
		req.Header.Set("Content-Type", mediaType)
	}
	resp, err := client.Do(req)
	if err != nil {
		return appointmentReply{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	if got := resp.Header.Get("Content-Type"); got != "application/json" {
		return appointmentReply{}, fmt.Errorf("HTTP %s: Content-Type %q, want application/json", resp.Status, got)
	}
	result := appointmentReply{status: resp.StatusCode}
	err = json.NewDecoder(resp.Body).Decode(&result.body)
	return result, err
}

func book(t *testing.T, server *httptest.Server, body string) appointmentReply {
	t.Helper()
	result, err := postAppointment(server.Client(), server.URL, "application/json", strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	return result
}

func wantAppointmentCount(t *testing.T, db *sql.DB, want int) {
	t.Helper()
	var got int
	if err := db.QueryRow(`SELECT COUNT(*) FROM appointments`).Scan(&got); err != nil {
		t.Fatal(err)
	}
	if got != want {
		t.Errorf("appointments: got %d rows, want %d", got, want)
	}
}

func TestAppointmentRejectsPartialOverlapAcrossTypes(t *testing.T) {
	db, server := appointmentFixture(t)
	first := book(t, server, appointmentBody("a", "2026-12-15", "10:00"))
	if first.status != 201 {
		t.Fatalf("first appointment: got %d %v, want 201", first.status, first.body)
	}
	second := book(t, server, appointmentBody("b", "2026-12-15", "10:45"))
	if second.status != 409 || second.body["code"] != "slot_unavailable" {
		t.Errorf("partial overlap: got %d %v, want 409 slot_unavailable", second.status, second.body)
	}
	wantAppointmentCount(t, db, 1)
}

func TestAppointmentContactExamples(t *testing.T) {
	data, err := os.ReadFile("../contract/examples/guest-contacts.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct{ Field, Input, Value, Code string }
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	for i, example := range cases {
		t.Run(fmt.Sprintf("%s/%d", example.Field, i), func(t *testing.T) {
			db, server := appointmentFixture(t)
			input := map[string]string{
				"meetingTypeId": "a", "date": "2026-12-15", "start": "10:00", "guestName": "Гость", "guestEmail": "guest@example.org",
			}
			input[example.Field] = example.Input
			body, err := json.Marshal(input)
			if err != nil {
				t.Fatal(err)
			}
			reply := book(t, server, string(body))
			if example.Code != "" {
				wantFieldError(t, reply, example.Field, example.Code)
				wantAppointmentCount(t, db, 0)
				return
			}
			if reply.status != 201 || reply.body[example.Field] != example.Value {
				t.Errorf("got %d %v, want 201 and %s=%q", reply.status, reply.body, example.Field, example.Value)
			}
			wantAppointmentCount(t, db, 1)
		})
	}
}

func wantFieldError(t *testing.T, reply appointmentReply, field, reason string) {
	t.Helper()
	want := map[string]any{"code": "validation_failed", "fields": []any{map[string]any{"field": field, "code": reason}}}
	if reply.status != 422 || !reflect.DeepEqual(reply.body, want) {
		t.Errorf("got %d %v, want 422 %v", reply.status, reply.body, want)
	}
}

func TestAppointmentCalendar(t *testing.T) {
	tests := []struct {
		name, id, date, start string
		status                int
		field, code           string
	}{
		{"tomorrow", "a", "2026-12-15", "13:00", 201, "", ""},
		{"last date", "a", "2026-12-28", "13:00", 201, "", ""},
		{"today", "a", "2026-12-14", "10:00", 409, "", "slot_unavailable"},
		{"day 15", "a", "2026-12-29", "10:00", 409, "", "slot_unavailable"},
		{"weekend", "a", "2026-12-19", "10:00", 422, "date", "non_working_day"},
		{"off grid", "a", "2026-12-15", "10:07", 422, "start", "invalid_start"},
		{"crosses lunch", "a", "2026-12-15", "13:15", 422, "start", "invalid_start"},
		{"after hours", "a", "2026-12-15", "18:15", 422, "start", "invalid_start"},
		{"impossible date", "a", "2026-02-29", "10:00", 422, "date", "invalid_date"},
		{"date format", "a", "2026-1-5", "10:00", 422, "date", "invalid_date"},
		{"impossible time", "a", "2026-12-15", "24:00", 422, "start", "invalid_time"},
		{"time format", "a", "2026-12-15", "9:00", 422, "start", "invalid_time"},
		{"no type", "zzz", "2026-12-15", "10:00", 404, "", "meeting_type_not_found"},
		{"empty ID", "", "2026-12-15", "10:00", 422, "meetingTypeId", "required"},
		{"empty date", "a", "", "10:00", 422, "date", "required"},
		{"empty time", "a", "2026-12-15", "", 422, "start", "required"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			db, server := appointmentFixture(t)
			reply := book(t, server, appointmentBody(test.id, test.date, test.start))
			switch test.status {
			case 201:
				id, ok := reply.body["id"].(string)
				if !ok || id == "" {
					t.Fatalf("no appointment ID: %v", reply)
				}
				want := map[string]any{
					"id": id, "meetingType": map[string]any{"id": "a", "title": "Тип", "description": "Час", "durationMinutes": 60.0},
					"date": test.date, "start": "13:00", "end": "14:00", "guestName": "Анна", "guestEmail": "anna+work@example.org",
				}
				if reply.status != 201 || !reflect.DeepEqual(reply.body, want) {
					t.Errorf("got %d %v, want 201 %v", reply.status, reply.body, want)
				}
				wantAppointmentCount(t, db, 1)
			case 422:
				wantFieldError(t, reply, test.field, test.code)
				wantAppointmentCount(t, db, 0)
			default:
				if reply.status != test.status || !reflect.DeepEqual(reply.body, map[string]any{"code": test.code}) {
					t.Errorf("got %d %v, want %d %s", reply.status, reply.body, test.status, test.code)
				}
				wantAppointmentCount(t, db, 0)
			}
		})
	}
}
