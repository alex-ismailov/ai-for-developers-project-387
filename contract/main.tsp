import "@typespec/http";
import "@typespec/openapi";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Calendar API" })
namespace Calendar;

/** Stable machine-readable error codes returned in `ErrorResponse.code`. */
union ErrorCode {
  INVALID_FIELD: "INVALID_FIELD",
  INVALID_JSON: "INVALID_JSON",
  SLOT_TAKEN: "SLOT_TAKEN",
  EVENT_TYPE_NOT_FOUND: "EVENT_TYPE_NOT_FOUND",
  START_IN_PAST: "START_IN_PAST",
  START_OUTSIDE_WINDOW: "START_OUTSIDE_WINDOW",
  START_OUTSIDE_HOURS: "START_OUTSIDE_HOURS",
  START_OFF_STEP: "START_OFF_STEP",
  INTERNAL_ERROR: "INTERNAL_ERROR",
}

/** The shared error body returned by every failed operation. */
model ErrorResponse {
  code: ErrorCode;
  message: string;
}

/** A meeting type the owner offers for booking. */
model EventType {
  @visibility(Lifecycle.Read)
  @format("uuid")
  id: string;

  title: string;
  description: string;
  durationMinutes: int32;

  @visibility(Lifecycle.Read)
  createdAt: utcDateTime;
}

@route("/api/v1/event-types")
@tag("EventTypes")
interface EventTypes {
  @get
  @summary("List event types")
  @operationId("listEventTypes")
  list(): EventType[] | Response<500> & ErrorResponse;

  @post
  @summary("Create an event type")
  @operationId("createEventType")
  create(@body body: EventType):
    | CreatedResponse & EventType
    | BadRequestResponse & ErrorResponse
    | Response<422> & ErrorResponse
    | Response<500> & ErrorResponse;
}

/** One booked interval, returned as-is (own length), clipped to the queried range. */
model OccupiedInterval {
  start: utcDateTime;
  end: utcDateTime;
}

/** Free slot starts and occupied intervals for a queried UTC range, both sorted by `start`. */
model Availability {
  starts: utcDateTime[];
  occupied: OccupiedInterval[];
}

@route("/api/v1/availability")
@tag("Availability")
interface AvailabilityOps {
  @get
  @summary("Get free slot starts and occupied intervals for an event type over a UTC range")
  @operationId("getAvailability")
  get(
    @query eventTypeId: string,
    @query from: utcDateTime,
    @query to: utcDateTime
  ):
    | Availability
    | NotFoundResponse & ErrorResponse
    | Response<422> & ErrorResponse
    | Response<500> & ErrorResponse;
}

/** A booked slot: the guest's chosen event type, start time, and contact details. */
model Booking {
  @visibility(Lifecycle.Read)
  @format("uuid")
  id: string;

  eventTypeId: string;
  start: utcDateTime;
  name: string;
  email: string;
  topic?: string | null;
}

/** The event-type slice nested in an owner's upcoming booking. */
model BookingEventTypeSummary {
  @format("uuid")
  id: string;

  title: string;
  durationMinutes: int32;
}

/** A future booking as the owner sees it, with the guest and event type summary. */
model BookingWithEventType {
  @visibility(Lifecycle.Read)
  @format("uuid")
  id: string;

  eventTypeId: string;
  start: utcDateTime;
  name: string;
  email: string;
  topic: string | null;
  eventType: BookingEventTypeSummary;
}

@route("/api/v1/bookings")
@tag("Bookings")
interface Bookings {
  @get
  @summary("List upcoming bookings")
  @operationId("listBookings")
  list(): BookingWithEventType[] | Response<500> & ErrorResponse;

  @post
  @summary("Create a booking for an event type slot")
  @operationId("createBooking")
  create(@body body: Booking):
    | CreatedResponse & Booking
    | BadRequestResponse & ErrorResponse
    | NotFoundResponse & ErrorResponse
    | ConflictResponse & ErrorResponse
    | Response<422> & ErrorResponse
    | Response<500> & ErrorResponse;
}
