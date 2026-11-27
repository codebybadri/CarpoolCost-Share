# CarpoolCost Share — Backend (Node.js + Express + MongoDB)

**Live API:** https://carpoolcost-share.onrender.com/api/health (Render free tier: the first request after ~15 idle minutes takes up to a minute while it wakes up)

REST API for **recurring commute coordination**. Commuters on similar routes post recurring ride offers, request seats, record the trips that actually happened, and split the cost fairly using distance and an agreed contribution rule.

## Features

| Requirement (from brief) | Where it lives |
|---|---|
| Recurring ride offers | `RideOffer` model (`daysOfWeek`, `departureTime`), `/api/offers` |
| Seat requests | `SeatRequest` model, `/api/offers/:id/requests`, `/api/requests/:id` |
| Trip records | `Trip` model, `/api/trips` |
| Cost shares from distance + agreed rule | `src/services/costService.js` (`equal`, `distance`, `fixed`), `/api/offers/:id/estimate` |
| MongoDB persistence | Mongoose models in `src/models` |
| Input validation | Mongoose schema rules + business checks in `src/services` |
| Error handling | `src/middleware/errorHandler.js` (one central handler) |

### Cost rules

`trip cost = distanceKm × costPerKm + extraCost (tolls, parking)`

- **equal**: everyone sharing pays the same. The driver counts as a sharer when `driverPays` is `true`.
- **distance**: each person pays in proportion to the km they ride. The driver's km count when `driverPays` is `true`.
- **fixed**: each rider pays `fixedAmount`, capped so the riders never pay more than the trip costs.
- The driver pays whatever the riders don't cover. The maths is done in paise, so the shares always add up exactly to the total.

## Project structure

```
carpool-cost-share-backend/
├── package.json
├── .env.example
├── scripts/seed.js              sample data
├── tests/costService.test.js    unit tests for the cost maths
└── src/
    ├── server.js                connects to DB, starts HTTP server
    ├── app.js                   Express app: JSON parser, routes, error handler
    ├── config/env.js            reads .env
    ├── config/db.js             MongoDB connection + index sync
    ├── routes/index.js          URL → controller map
    ├── controllers/             read req, call service, send status + JSON
    ├── services/                business rules (seats, statuses, trips, costs)
    ├── models/                  Mongoose schemas = DB structure + validation
    ├── middleware/errorHandler.js
    └── utils/httpError.js
```

## Setup (Windows, macOS or Linux)

You need **Node.js 20.12 or newer** (`node -v`) and **MongoDB Community Server** running locally (default port 27017). Free MongoDB Atlas also works: put its connection string in `.env`.

```bash
cd carpool-cost-share-backend
npm install
cp .env.example .env        # Windows cmd: copy .env.example .env
npm run seed                # loads sample users, offers, requests, one trip; prints their ids
npm test                    # cost calculator unit tests
npm start                   # API at http://localhost:5000/api
```

The collections and indexes are created automatically on start. There is no separate migration step, because MongoDB is schemaless and the schema lives in the Mongoose models.

## Testing every endpoint with curl

Run these in **Git Bash** on Windows (it ships with Git), or any macOS/Linux terminal. Windows `cmd` handles quotes differently. First copy the ids that `npm run seed` printed:

```bash
API=http://localhost:5000/api      # or the live server: API=https://carpoolcost-share.onrender.com/api
ASHA=<ASHA_ID>; RAVI=<RAVI_ID>; MEERA=<MEERA_ID>; KARAN=<KARAN_ID>
OFFER=<WEEKDAY_OFFER_ID>; WEEKEND=<WEEKEND_OFFER_ID>; TRIP=<TRIP_ID>
```

### Health
```bash
curl $API/health
```

### Users
```bash
# create → 201
curl -X POST $API/users -H "Content-Type: application/json" \
  -d '{"name":"Neha Das","email":"neha@example.com","phone":"9123456780"}'
# list → 200
curl $API/users
# get one → 200
curl $API/users/$RAVI
# duplicate email → 409
curl -X POST $API/users -H "Content-Type: application/json" -d '{"name":"Copy","email":"ravi@example.com"}'
```

### Ride offers (recurring)
```bash
# create → 201
curl -X POST $API/offers -H "Content-Type: application/json" -d '{
  "driver":"'$KARAN'","origin":"Dum Dum","destination":"Esplanade","distanceKm":15,
  "departureTime":"09:15","daysOfWeek":["MON","WED","FRI"],"totalSeats":2,
  "costPerKm":8,"extraCostPerTrip":20,"contributionRule":"equal","driverPays":true}'
# list with filters (all optional) → 200
curl "$API/offers?origin=salt&destination=park&day=MON&hasSeats=true"
# get one → 200 (shows seatsTaken / totalSeats)
curl $API/offers/$OFFER
# update → 200
curl -X PATCH $API/offers/$OFFER -H "Content-Type: application/json" -d '{"costPerKm":10,"departureTime":"08:45"}'
# cost estimate for current riders, plus a prospective rider riding 12 km → 200
curl "$API/offers/$OFFER/estimate?riderDistanceKm=12"
# deactivate (soft delete; pending requests auto-rejected) → 200
curl -X DELETE $API/offers/$WEEKEND
```

### Seat requests
```bash
# Karan requests a seat on Asha's weekday offer → 201
curl -X POST $API/offers/$OFFER/requests -H "Content-Type: application/json" \
  -d '{"rider":"'$KARAN'","pickupPoint":"Ruby crossing","riderDistanceKm":12,"message":"Weekdays please"}'
# requests for an offer (optional ?status=pending) → 200
curl "$API/offers/$OFFER/requests?status=pending"
# a rider's own requests → 200
curl "$API/requests?rider=$KARAN"
# accept / reject / cancel → 200   (paste the request _id from the create response)
REQ=<REQUEST_ID>
curl -X PATCH $API/requests/$REQ -H "Content-Type: application/json" -d '{"status":"accepted"}'
curl -X PATCH $API/requests/$REQ -H "Content-Type: application/json" -d '{"status":"cancelled"}'
```

### Trip records
```bash
# record a trip; riders defaults to all accepted riders → 201 with each person's share
# (date must be a past or current day the offer runs on, e.g. a recent Monday)
curl -X POST $API/trips -H "Content-Type: application/json" \
  -d '{"offer":"'$OFFER'","date":"2026-11-23","riders":["'$RAVI'"],"extraCost":50}'
# list trips + per-person totals (all filters optional) → 200
curl "$API/trips?offer=$OFFER&user=$RAVI&from=2026-11-01&to=2026-11-30"
# get one → 200
curl $API/trips/$TRIP
```

### Error cases an evaluator may try
```bash
curl $API/offers/abc                                                     # 400 invalid id
curl $API/offers/64b000000000000000000000                                # 404 not found
curl -X POST $API/users -H "Content-Type: application/json" -d '{bad'    # 400 invalid JSON
curl -X POST $API/offers -H "Content-Type: application/json" \
  -d '{"driver":"'$ASHA'","origin":"A","destination":"B","distanceKm":-5,"departureTime":"25:00","daysOfWeek":["MON","MON"],"totalSeats":0,"costPerKm":5}'   # 400 with per-field details
curl -X POST $API/offers/$OFFER/requests -H "Content-Type: application/json" -d '{"rider":"'$ASHA'"}'   # 400 driver can't book own car
curl -X POST $API/offers/$OFFER/requests -H "Content-Type: application/json" -d '{"rider":"'$RAVI'"}'   # 409 already has a request
curl -X POST $API/offers/$OFFER/requests -H "Content-Type: application/json" -d '{"rider":"'$KARAN'","riderDistanceKm":500}'  # 400 longer than the route
curl -X PATCH $API/requests/<REJECTED_OR_CANCELLED_ID> -H "Content-Type: application/json" -d '{"status":"accepted"}'  # 409 invalid transition
curl -X PATCH $API/offers/$OFFER -H "Content-Type: application/json" -d '{"totalSeats":1}'  # 400 below seats already taken
curl -X POST $API/trips -H "Content-Type: application/json" -d '{"offer":"'$OFFER'","date":"2099-01-05"}'  # 400 future date
curl -X POST $API/trips -H "Content-Type: application/json" -d '{"offer":"'$OFFER'","date":"2026-11-22"}'  # 400 offer doesn't run on SUN
curl -X POST $API/trips -H "Content-Type: application/json" -d '{"offer":"'$OFFER'","date":"2026-02-30"}'  # 400 not a real date
# posting the same offer + date twice → 409 duplicate trip
curl $API/does-not-exist                                                 # 404 unknown route
```

## API summary

| Method | URL | Success | Purpose |
|---|---|---|---|
| GET | /api/health | 200 | Liveness check |
| POST | /api/users | 201 | Create commuter |
| GET | /api/users, /api/users/:id | 200 | List / get |
| POST | /api/offers | 201 | Create recurring ride offer |
| GET | /api/offers | 200 | Search: origin, destination, day, driver, hasSeats, includeInactive |
| GET | /api/offers/:id | 200 | Offer details |
| PATCH | /api/offers/:id | 200 | Edit offer / reactivate (`active:true`) |
| DELETE | /api/offers/:id | 200 | Deactivate (soft delete) |
| GET | /api/offers/:id/estimate | 200 | Cost split preview (`?riderDistanceKm=`) |
| POST | /api/offers/:id/requests | 201 | Request a seat |
| GET | /api/offers/:id/requests | 200 | Requests on an offer (`?status=`) |
| GET | /api/requests | 200 | Filter by rider, offer, status |
| PATCH | /api/requests/:id | 200 | accepted / rejected / cancelled |
| POST | /api/trips | 201 | Record a trip and its cost shares |
| GET | /api/trips | 200 | List + per-user totals (offer, user, from, to) |
| GET | /api/trips/:id | 200 | Trip details |

Error statuses: **400** bad input, **404** not found, **409** conflict (duplicate, full car, invalid status change), **413** body too large, **500** unexpected.

## Viva notes

### Request → database → response
1. `app.js` parses the JSON body (max 10 kb). Malformed JSON is rejected with 400.
2. `routes/index.js` matches the URL to a controller function.
3. The **controller** only reads `req.params`, `req.query` and `req.body`, calls a **service**, and sends the status code with JSON.
4. The **service** applies the business rules (seat limits, allowed status changes, valid trip days) and calls the **Mongoose model**.
5. The **model** validates against the schema (types, required fields, ranges, enums, regex) and saves to MongoDB.
6. Any thrown error goes to the single **errorHandler**, which maps it to 400, 404, 409 or 500 JSON. Express 5 forwards async errors automatically, so there is no try/catch in every route.

### Design choices
- **Four collections:** User, RideOffer, SeatRequest, Trip. Relationships are ObjectId references, like foreign keys.
- **SeatRequest is its own collection, not an array inside the offer.** It has its own lifecycle (pending → accepted, rejected or cancelled) and needs querying by rider ("my requests").
- **Trips are snapshots.** `costPerKm`, the rule and each share are copied in, so editing an offer later never changes past records.
- **`seatsTaken` counter with an atomic `$inc`:** the update only matches while `seatsTaken < totalSeats`, so two simultaneous accepts can't overbook the car.
- **Soft delete for offers:** deleting an offer would orphan its trip history.
- **Unique indexes:** user email, and one trip per offer per date. MongoDB enforces them, and the error handler turns a violation into 409.
- **Money in paise (integers):** avoids floating-point drift. The driver's share is the remainder, so the total always matches.
- **Status codes:** 201 after creation, 400 when the client sent bad data, 404 when an id doesn't exist, 409 when the data is fine but clashes with the current state.
- **Security:** only whitelisted fields are copied from the body (`pick`), so a client can't set `seatsTaken` or the `driver` on update. Query values are forced to strings and search text is regex-escaped, which blocks operator injection.

### Edge cases handled
Invalid ObjectId, unknown id, malformed JSON, missing or invalid fields with per-field messages, duplicate email, duplicate open seat request, a driver booking their own car, rider distance longer than the route, a full car, a request on an inactive offer, invalid status transitions (e.g. rejected → accepted), cancelling an accepted seat (frees it), reducing seats below those taken, trips on future dates, impossible dates (Feb 30), or days the offer doesn't run, duplicate trip for the same day, a trip rider who isn't an accepted rider, the fixed rule charging more than the trip cost, and the shares summing exactly to the total.

### Known limits (good "future scope" answers)
- No login or authorisation: any client can act as any user id. Next step: JWT auth, with only the driver allowed to accept requests.
- Seat requests cover every day the offer runs; there's no per-day booking.
- No pagination on list endpoints.
