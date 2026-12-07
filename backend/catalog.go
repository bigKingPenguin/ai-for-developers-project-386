package main

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/url"
	"os"
	"path/filepath"

	"github.com/bigKingPenguin/ai-for-developers-project-386/backend/internal/api/generated"
	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"
)

func openCalendar(path string) (*sql.DB, error) {
	absolute, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(absolute), 0700); err != nil {
		return nil, err
	}
	dsn := url.URL{Scheme: "file", Path: absolute}
	query := url.Values{"_pragma": {"foreign_keys(ON)", "busy_timeout(5000)"}}
	dsn.RawQuery = query.Encode()
	db, err := sql.Open("sqlite", dsn.String())
	if err != nil {
		return nil, err
	}
	_, err = db.Exec(`CREATE TABLE IF NOT EXISTS meeting_types (
		id TEXT PRIMARY KEY NOT NULL CHECK (length(id) > 0),
		title TEXT NOT NULL, description TEXT NOT NULL,
		title_key TEXT NOT NULL, description_key TEXT NOT NULL,
		duration_minutes INTEGER NOT NULL CHECK (duration_minutes IN (15, 30, 60)),
		created_at INTEGER NOT NULL,
		UNIQUE (title_key, description_key, duration_minutes)
	)`)
	if err != nil {
		_ = db.Close()
		return nil, err
	}
	return db, nil
}

type catalog struct{ db *sql.DB }

func (c catalog) ListMeetingTypes(ctx context.Context, _ generated.ListMeetingTypesRequestObject) (generated.ListMeetingTypesResponseObject, error) {
	rows, err := c.db.QueryContext(ctx, `SELECT id, title, description, duration_minutes
		FROM meeting_types ORDER BY created_at DESC, id DESC`)
	if err != nil {
		return catalogFailure(err), nil
	}
	defer func() { _ = rows.Close() }()
	types := generated.ListMeetingTypes200JSONResponse{}
	for rows.Next() {
		var item generated.MeetingType
		if err := rows.Scan(&item.Id, &item.Title, &item.Description, &item.DurationMinutes); err != nil {
			return catalogFailure(err), nil
		}
		types = append(types, item)
	}
	if err := rows.Err(); err != nil {
		return catalogFailure(err), nil
	}
	return types, nil
}

func catalogFailure(err error) generated.ListMeetingTypesResponseObject {
	log.Printf("read meeting types: %v", err)
	if isSQLiteBusy(err) {
		return generated.ListMeetingTypes503JSONResponse{Code: generated.ServiceUnavailable}
	}
	return generated.ListMeetingTypes500JSONResponse{Code: generated.InternalError}
}

func isSQLiteBusy(err error) bool {
	var sqliteErr *sqlite.Error
	return errors.As(err, &sqliteErr) && sqliteErr.Code()&255 == sqlite3.SQLITE_BUSY
}
