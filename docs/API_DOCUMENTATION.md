
# SlotBook - API Documentation

## 1. Introduction

SlotBook is a Clinic Appointment Booking System developed using the MERN stack. The backend provides REST APIs to manage users, providers and appointments.

## 2. Technologies

- Node.js
- Express.js
- MongoDB
- Mongoose
- React.js

## 3. API Endpoints

### Appointment APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/providers/:id/slots?date=YYYY-MM-DD | Get available appointment slots |
| POST | /api/appointments | Book an appointment |

### Authentication APIs

Authentication endpoints are implemented through the authentication routes. Refer to `server/src/routes/index.js` and `server/src/controllers/authController.js` for the exact paths and methods.

### Provider APIs

Provider-related endpoints are implemented through the provider controller and route configuration.

Refer to:
- `server/src/controllers/providerController.js`
- `server/src/routes/index.js`

## 4. Request and Response

### Get Available Slots

Method: GET

Endpoint:
`/api/providers/:id/slots?date=YYYY-MM-DD`

Purpose:
Retrieve available appointment slots for a selected provider and date.

### Book Appointment

Method: POST

Endpoint:
`/api/appointments`

Purpose:
Submit an appointment booking request.

The exact request fields and response structure should be verified from the controller before documenting sample JSON.

## 5. Error Handling

The application uses backend middleware for handling errors.

Relevant files:
- `server/src/middleware/errorHandler.js`
- `server/src/middleware/asyncHandler.js`

## 6. Database

MongoDB is used for storing application data.

Models:
- User.js
- Appointment.js

## 7. API Testing

API testing should cover:
- Valid requests
- Missing required fields
- Invalid input
- Unauthorized requests
- Invalid provider or appointment IDs
- Database errors

