package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"log"
	"slices"
	"strings"
	"time"

	api "github.com/bigKingPenguin/ai-for-developers-project-386/backend/internal/api/generated"
	openapitypes "github.com/oapi-codegen/runtime/types"
)

func invalidAppointment(field api.AppointmentFieldErrorField, code api.AppointmentFieldErrorCode) api.CreateAppointment422JSONResponse {
	return api.CreateAppointment422JSONResponse{Code: api.ValidationFailed, Fields: []api.AppointmentFieldError{{Field: field, Code: code}}}
}

func appointmentFailure(err error) api.CreateAppointmentResponseObject {
	log.Printf("create appointment: %v", err)
	if sqliteBusy(err) {
		return api.CreateAppointment503JSONResponse{Code: api.ServiceUnavailable}
	}
	return api.CreateAppointment500JSONResponse{Code: api.InternalError}
}

func (c catalog) CreateAppointment(ctx context.Context, req api.CreateAppointmentRequestObject) (api.CreateAppointmentResponseObject, error) {
	input := req.Body
	date, err := time.ParseInLocation(time.DateOnly, input.Date, moscow)
	if err != nil {
		return invalidAppointment(api.Date, api.InvalidDate), nil
	}
	clock, err := time.Parse("15:04", input.Start)
	if err != nil || clock.Format("15:04") != input.Start {
		return invalidAppointment(api.Start, api.InvalidTime), nil
	}
	tx, err := c.db.BeginTx(ctx, nil)
	if err != nil {
		return appointmentFailure(err), nil
	}
	defer func() { _ = tx.Rollback() }()
	first := firstBookingDate(c.now())
	var mt api.MeetingType
	err = tx.QueryRowContext(ctx, `SELECT id, title, description, duration_minutes FROM meeting_types WHERE id = ?`, input.MeetingTypeId).
		Scan(&mt.Id, &mt.Title, &mt.Description, &mt.DurationMinutes)
	if errors.Is(err, sql.ErrNoRows) {
		return api.CreateAppointment404JSONResponse{Code: api.MeetingTypeNotFound}, nil
	}
	if err != nil {
		return appointmentFailure(err), nil
	}
	if date.Before(first) || !date.Before(first.AddDate(0, 0, bookingWindowDays)) {
		return api.CreateAppointment409JSONResponse{Code: api.SlotUnavailable}, nil
	}
	slots := slotsForDate(date, int(mt.DurationMinutes), nil)
	if len(slots) == 0 {
		return invalidAppointment(api.Date, api.NonWorkingDay), nil
	}
	if !slices.ContainsFunc(slots, func(slot api.Slot) bool { return slot.Start == input.Start }) {
		return invalidAppointment(api.Start, api.InvalidStart), nil
	}
	start := date.Add(time.Duration(clock.Hour()*60+clock.Minute()) * time.Minute)
	end := start.Add(time.Duration(mt.DurationMinutes) * time.Minute)
	var overlap bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM appointments
		WHERE starts_at < ? AND ends_at > ?)`, end.Unix(), start.Unix()).Scan(&overlap)
	if err != nil {
		return appointmentFailure(err), nil
	}
	if overlap {
		return api.CreateAppointment409JSONResponse{Code: api.SlotUnavailable}, nil
	}
	result := api.CreateAppointment201JSONResponse{
		Id: rand.Text(), MeetingType: mt, Date: openapitypes.Date{Time: date}, Start: input.Start, End: end.Format("15:04"),
		GuestName: strings.TrimSpace(input.GuestName), GuestEmail: strings.TrimSpace(input.GuestEmail),
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO appointments (id, meeting_type_id, guest_name, guest_email, starts_at, ends_at)
		VALUES (?, ?, ?, ?, ?, ?)`, result.Id, mt.Id, result.GuestName, result.GuestEmail, start.Unix(), end.Unix())
	if err != nil {
		return appointmentFailure(err), nil
	}
	if err := tx.Commit(); err != nil {
		return appointmentFailure(err), nil
	}
	return result, nil
}
