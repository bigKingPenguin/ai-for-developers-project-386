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
  @body body: { code: "meeting_type_not_found" };
} | ReadFailure;
