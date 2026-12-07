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
  title: MeetingType.title;
  description: MeetingType.description;
  // Keep the original JSON number until the integer check, without float rounding.
  @extension("x-go-type", "json.Number")
  durationMinutes: DurationMinutes;
  ...Record<never>;
}

model FieldError {
  field: "title" | "description" | "durationMinutes";
  code: "required" | "invalid_type" | "too_long" | "must_be_single_line" | "unsupported_duration";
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
alias InternalFailure = Failure<500, InternalErrorBody>;
alias ServiceUnavailableFailure = Failure<503, ServiceUnavailableBody>;
alias PostRequestFailure = Failure<400, InvalidRequestBody> | Failure<413, RequestBodyTooLargeBody>
  | Failure<415, UnsupportedMediaTypeBody> | Failure<422, ValidationFailure>;

@route("/api/meeting-types")
@post
@operationId("createMeetingType")
op createMeetingType(@body body: MeetingTypeInput): {
  @statusCode status: 201;
  @body body: MeetingType;
} | PostRequestFailure | Failure<409, { code: "duplicate_meeting_type" }>
  | InternalFailure | ServiceUnavailableFailure;

@route("/api/meeting-types")
@get
@operationId("listMeetingTypes")
op listMeetingTypes(): MeetingType[] | InternalFailure | ServiceUnavailableFailure;
