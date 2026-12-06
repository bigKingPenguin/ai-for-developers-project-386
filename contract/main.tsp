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

@route("/api/meeting-types")
@get
@operationId("listMeetingTypes")
op listMeetingTypes(): MeetingType[] | {
  @statusCode status: 500;
  @body body: { code: "internal_error" };
} | {
  @statusCode status: 503;
  @body body: { code: "service_unavailable" };
};
