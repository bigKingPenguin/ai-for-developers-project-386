package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"math/big"
	"strings"
	"unicode/utf8"

	"github.com/bigKingPenguin/ai-for-developers-project-386/backend/internal/api/generated"
	"github.com/google/uuid"
	"golang.org/x/text/cases"
)

func (c catalog) CreateMeetingType(ctx context.Context, req generated.CreateMeetingTypeRequestObject) (generated.CreateMeetingTypeResponseObject, error) {
	duration, code := meetingDuration(req.Body.DurationMinutes)
	if code != "" {
		return validationFailed(generated.FieldError{Field: generated.DurationMinutes, Code: code}), nil
	}
	item := generated.MeetingType{
		Id:              uuid.NewString(),
		Title:           strings.TrimSpace(req.Body.Title),
		Description:     strings.TrimSpace(req.Body.Description),
		DurationMinutes: duration,
	}
	if field := invalidText(generated.Title, item.Title, 100); field != nil {
		return validationFailed(*field), nil
	}
	if field := invalidText(generated.Description, item.Description, 500); field != nil {
		return validationFailed(*field), nil
	}
	fold := cases.Fold()
	err := c.db.QueryRowContext(ctx, `INSERT INTO meeting_types
		(id, title, description, duration_minutes, title_key, description_key, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(title_key, description_key, duration_minutes) DO NOTHING RETURNING id`,
		item.Id, item.Title, item.Description, item.DurationMinutes,
		fold.String(item.Title), fold.String(item.Description), c.now().UnixNano()).Scan(&item.Id)
	if errors.Is(err, sql.ErrNoRows) {
		return generated.CreateMeetingType409JSONResponse{Code: generated.DuplicateMeetingType}, nil
	}
	if err != nil {
		log.Printf("create meeting type: %v", err)
		if sqliteBusy(err) {
			return generated.CreateMeetingType503JSONResponse{Code: generated.ServiceUnavailable}, nil
		}
		return generated.CreateMeetingType500JSONResponse{Code: generated.InternalError}, nil
	}
	return generated.CreateMeetingType201JSONResponse(item), nil
}

// JSON допускает и 3e1, и 30.0. Сравнение точного числа не округляет дробь до 30.
func meetingDuration(n json.Number) (generated.MeetingTypeDurationMinutes, generated.FieldErrorCode) {
	number, ok := new(big.Rat).SetString(n.String())
	if !ok || !number.IsInt() {
		return 0, generated.InvalidType
	}
	if number.Num().IsInt64() {
		value := generated.MeetingTypeDurationMinutes(number.Num().Int64())
		if value.Valid() {
			return value, ""
		}
	}
	return 0, generated.UnsupportedDuration
}

func invalidText(field generated.FieldErrorField, value string, limit int) *generated.FieldError {
	var reason generated.FieldErrorCode
	switch {
	case value == "":
		reason = generated.Required
	case utf8.RuneCountInString(value) > limit:
		reason = generated.TooLong
	case (field == generated.Title || field == generated.GuestName) && strings.ContainsAny(value, "\r\n\v\f\u0085\u2028\u2029"):
		reason = generated.MustBeSingleLine
	default:
		return nil
	}
	return &generated.FieldError{Field: field, Code: reason}
}

func validationFailed(field generated.FieldError) generated.CreateMeetingType422JSONResponse {
	return generated.CreateMeetingType422JSONResponse{Code: generated.ValidationFailed, Fields: []generated.FieldError{field}}
}
