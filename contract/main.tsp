import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "By Appointment Only" })
namespace Booking;

model MeetingType {
  @minLength(1) id: string;
  title: string;
  description: string;
  durationMinutes: 15 | 30 | 60;
}

model InternalErrorBody {
  code: "internal_error";
}

model ServiceUnavailableBody {
  code: "service_unavailable";
}

alias ReadFailure = {
  @statusCode status: 500;
  @body body: InternalErrorBody;
} | {
  @statusCode status: 503;
  @body body: ServiceUnavailableBody;
};

@route("/api/meeting-types")
@get
@operationId("listMeetingTypes")
op listMeetingTypes(): MeetingType[] | ReadFailure;

@pattern("^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")
scalar MoscowTime extends string;

model Slot {
  start: MoscowTime;
  end: MoscowTime;
}

model AvailabilityDay {
  date: plainDate;
  slots: Slot[];
}

model Availability {
  @minItems(14) @maxItems(14) days: AvailabilityDay[];
}

@route("/api/meeting-types/{meetingTypeId}/availability")
@get
@operationId("getMeetingTypeAvailability")
op getMeetingTypeAvailability(@path @minLength(1) meetingTypeId: string): Availability | {
  @statusCode status: 404;
  @body body: MeetingTypeNotFoundBody;
} | ReadFailure;

model MeetingTypeNotFoundBody {
  code: "meeting_type_not_found";
}

model CreateAppointmentInput {
  meetingTypeId: string;
  @doc("Календарная дата YYYY-MM-DD по Москве.") date: string;
  @doc("Время начала HH:mm по Москве.") start: string;
  guestName: string;
  guestEmail: string;
}

model Appointment {
  @minLength(1) id: string;
  meetingType: MeetingType;
  date: plainDate;
  start: MoscowTime;
  end: MoscowTime;
  guestName: string;
  guestEmail: string;
}

model AppointmentFieldError {
  field: "meetingTypeId" | "date" | "start" | "guestName" | "guestEmail";
  code: "required" | "invalid_type" | "too_long" | "must_be_single_line" | "invalid_email"
    | "invalid_date" | "non_working_day" | "invalid_time" | "invalid_start";
}

model AppointmentValidationError {
  code: "validation_failed";
  @minItems(1) fields: AppointmentFieldError[];
}

@route("/api/appointments")
@post
@operationId("createAppointment")
op createAppointment(@body body: CreateAppointmentInput): {
  @statusCode status: 201;
  @body body: Appointment;
} | {
  @statusCode status: 400;
  @body body: { code: "invalid_request" };
} | {
  @statusCode status: 404;
  @body body: MeetingTypeNotFoundBody;
} | {
  @statusCode status: 409;
  @body body: { code: "slot_unavailable" };
} | {
  @statusCode status: 413;
  @body body: { code: "request_body_too_large" };
} | {
  @statusCode status: 415;
  @body body: { code: "unsupported_media_type" };
} | {
  @statusCode status: 422;
  @body body: AppointmentValidationError;
} | ReadFailure;
