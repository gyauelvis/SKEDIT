import { NextRequest, NextResponse } from "next/server";

export interface ScheduleEntry {
    day: string;
    time: string;
    subject: string;
    course_code: string;
    lecturer: string;
    venue: string;
}

interface CalendarSyncRequest {
  schedule: ScheduleEntry[];
  semesterStart: string; 
  semesterEnd: string; 
  calendarId?: string; 
  timeZone?: string; 
}

export async function POST(request: NextRequest) {
  try {
    const body: CalendarSyncRequest = await request.json();

    if (!body.schedule || !body.semesterStart || !body.semesterEnd) {
      return NextResponse.json(
        { error: "Missing required fields: schedule, semesterStart, semesterEnd, accessToken" },
        { status: 400 }
      );
    }

    const {
      schedule,
      semesterStart,
      semesterEnd,
      accessToken,
      calendarId = 'primary',
      timeZone = 'UTC'
    } = body;

    const semesterStartDate = new Date(semesterStart);
    const semesterEndDate = new Date(semesterEnd);

    if (isNaN(semesterStartDate.getTime()) || isNaN(semesterEndDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid date format for semesterStart or semesterEnd" },
        { status: 400 }
      );
    }

    const results = await syncToGoogleCalendar(
      schedule,
      semesterStartDate,
      semesterEndDate,
      accessToken,
      calendarId,
      timeZone
    );

    return NextResponse.json({
      success: true,
      message: "Calendar events synced successfully",
      createdEvents: results.length,
      events: results
    });

  } catch (error) {
    console.error('Calendar sync error:', error);
    return NextResponse.json(
      { 
        error: "Failed to sync calendar events",
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

const syncToGoogleCalendar = async (
  schedule: ScheduleEntry[],
  semesterStart: Date,
  semesterEnd: Date,
  accessToken: string,
  calendarId: string = 'primary',
  timeZone: string = 'UTC'
) => {
  const dayMap = {
    'Sunday': 0,
    'Monday': 1,
    'Tuesday': 2,
    'Wednesday': 3,
    'Thursday': 4,
    'Friday': 5,
    'Saturday': 6
  };

  const createdEvents = [];

  // Create events one by one (Google Calendar API doesn't support batch creation in a single call)
  for (const entry of schedule) {
    try {
      // Parse time
      const [startTime, endTime] = entry.time.split('-');
      const [startHour, startMinute] = startTime.split(':').map(Number);
      const [endHour, endMinute] = endTime.split(':').map(Number);

      // Validate time format
      if (isNaN(startHour) || isNaN(startMinute) || isNaN(endHour) || isNaN(endMinute)) {
        console.error(`Invalid time format for entry: ${entry.subject}`);
        continue;
      }

      // Get day of week number
      const dayOfWeek = dayMap[entry.day as keyof typeof dayMap];
      if (dayOfWeek === undefined) {
        console.error(`Invalid day: ${entry.day}`);
        continue;
      }

      // Calculate first occurrence
      const firstOccurrence = new Date(semesterStart);
      const daysUntilTarget = (7 + dayOfWeek - semesterStart.getDay()) % 7;
      firstOccurrence.setDate(semesterStart.getDate() + daysUntilTarget);
      firstOccurrence.setHours(startHour, startMinute, 0, 0);

      // Calculate end time for first occurrence
      const firstOccurrenceEnd = new Date(firstOccurrence);
      firstOccurrenceEnd.setHours(endHour, endMinute, 0, 0);

      // Format recurrence rule (RFC 5545 format)
      const untilDate = new Date(semesterEnd);
      const untilString = untilDate.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      const recurrenceRule = `RRULE:FREQ=WEEKLY;UNTIL=${untilString}`;

      const eventData = {
        summary: entry.subject,
        location: entry.venue,
        description: `Course Code: ${entry.course_code}\nLecturer: ${entry.lecturer}`,
        start: {
          dateTime: firstOccurrence.toISOString(),
          timeZone: timeZone,
        },
        end: {
          dateTime: firstOccurrenceEnd.toISOString(),
          timeZone: timeZone,
        },
        recurrence: [recurrenceRule],
      };

      // Create individual event
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`,
          },
          body: JSON.stringify(eventData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error(`Failed to create event for ${entry.subject}:`, errorData);
        continue;
      }

      const createdEvent = await response.json();
      createdEvents.push({
        id: createdEvent.id,
        summary: createdEvent.summary,
        start: createdEvent.start,
        end: createdEvent.end,
      });

    } catch (error) {
      console.error(`Error creating event for ${entry.subject}:`, error);
      continue;
    }
  }

  return createdEvents;
};