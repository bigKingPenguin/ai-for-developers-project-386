import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "By Appointment Only" })
namespace Booking;

alias DurationMinutes = 15 | 30 | 60;

model MeetingType {
  @minLength(1) id: string;
  title: string;
  description: string;
  durationMinutes: DurationMinutes;
}

model MeetingTypeInput {
  /** Trim leading and trailing Unicode whitespace, then require a single line of 1–100 Unicode code points. */
  title: MeetingType.title;
  /** Trim leading and trailing Unicode whitespace, then require 1–500 Unicode code points. Preserve internal spaces and line breaks. */
  description: MeetingType.description;
  // Keep the original JSON number until the integer check, without float rounding.
  @extension("x-go-type", "json.Number")
  durationMinutes: DurationMinutes;
  ...Record<never>;
}

model FieldError {
  field: "title" | "description" | "durationMinutes" | "meetingTypeId" | "date" | "start" | "guestName" | "guestEmail";
  code: "required" | "invalid_type" | "too_long" | "must_be_single_line" | "unsupported_duration"
    | "invalid_email" | "invalid_date" | "non_working_day" | "invalid_time" | "invalid_start";
}

model ValidationFailure {
  code: "validation_failed";
  @minItems(1) fields: FieldError[];
}

model Failure<Status extends int32, Body> {
  @statusCode status: Status;
  @body body: Body;
}

model InvalidRequestBody { code: "invalid_request"; }
model RequestBodyTooLargeBody { code: "request_body_too_large"; }
model UnsupportedMediaTypeBody { code: "unsupported_media_type"; }
model InternalErrorBody { code: "internal_error"; }
model ServiceUnavailableBody { code: "service_unavailable"; }
alias TechnicalFailure = Failure<500, InternalErrorBody> | Failure<503, ServiceUnavailableBody>;
alias PostRequestFailure = Failure<400, InvalidRequestBody> | Failure<413, RequestBodyTooLargeBody>
  | Failure<415, UnsupportedMediaTypeBody> | Failure<422, ValidationFailure>;

@route("/api/meeting-types")
@post
@operationId("createMeetingType")
op createMeetingType(@body body: MeetingTypeInput): {
  @statusCode status: 201;
  @body body: MeetingType;
} | PostRequestFailure | Failure<409, { code: "duplicate_meeting_type" }>
  | TechnicalFailure;

@route("/api/meeting-types")
@get
@operationId("listMeetingTypes")
op listMeetingTypes(): MeetingType[] | TechnicalFailure;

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
op getMeetingTypeAvailability(@path @minLength(1) meetingTypeId: string): Availability
  | Failure<404, MeetingTypeNotFoundBody> | TechnicalFailure;

model MeetingTypeNotFoundBody {
  code: "meeting_type_not_found";
}

model CreateAppointmentInput {
  meetingTypeId: string;
  // Keep the text for calendar validation even if a decoder skips format checks.
  @extension("x-go-type", "string") date: plainDate;
  start: MoscowTime;
  /** Trim leading and trailing Unicode whitespace, then require a single line of 1–100 Unicode code points. */
  guestName: string;
  /** Trim leading and trailing Unicode whitespace, then require one syntactically valid email address. */
  guestEmail: string;
  ...Record<never>;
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

@route("/api/appointments")
@post
@operationId("createAppointment")
op createAppointment(@body body: CreateAppointmentInput): {
  @statusCode status: 201;
  @body body: Appointment;
} | PostRequestFailure | Failure<404, MeetingTypeNotFoundBody>
  | Failure<409, { code: "slot_unavailable" }> | TechnicalFailure;

model UpcomingAppointment {
  ...Appointment;
  isCurrent: boolean;
}

@route("/api/appointments/upcoming")
@get
@operationId("listUpcomingAppointments")
op listUpcomingAppointments(): UpcomingAppointment[] | TechnicalFailure;
