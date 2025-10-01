import { ScheduleEntry } from '@/types';

const syncToGoogleCalendar = async (schedule: ScheduleEntry[], semesterStart: Date, semesterEnd: Date, session: string) => {
    const events = schedule.map((entry) => {
        const [startHour, startMinute] = entry.time.split('-')[0].split(':').map(Number);
        const [endHour, endMinute] = entry.time.split('-')[1].split(':').map(Number);

        const dayOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(entry.day);
        const firstOccurrence = new Date(semesterStart);
        firstOccurrence.setDate(semesterStart.getDate() + ((7 + dayOfWeek - semesterStart.getDay()) % 7));
        firstOccurrence.setHours(startHour, startMinute, 0, 0);

        const lastOccurrence = new Date(semesterEnd);
        lastOccurrence.setDate(semesterEnd.getDate() + ((7 + dayOfWeek - semesterEnd.getDay()) % 7));
        lastOccurrence.setHours(endHour, endMinute, 0, 0);

        return {
            title: entry.subject,
            start: firstOccurrence,
            end: new Date(firstOccurrence.getTime() + (endHour - startHour) * 60 * 60 * 1000 + (endMinute - startMinute) * 60 * 1000),
            location: entry.venue,
            description: `Course Code: ${entry.course_code}\nLecturer: ${entry.lecturer}`,
            recurrence: `RRULE:FREQ=WEEKLY;UNTIL=${lastOccurrence.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
        };
    });

    try {
        for (const event of events) {
            const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session}`,
                },
                body: JSON.stringify({
                    summary: event.title,
                    location: event.location,
                    description: event.description,
                    start: {
                        dateTime: event.start.toISOString(),
                        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, 
                    },
                    end: {
                        dateTime: event.end.toISOString(),
                        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    },
                    recurrence: [event.recurrence],
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`Failed to create event "${event.title}":`, errorText);
                throw new Error(`Failed to create event: ${errorText}`);
            }
        }

        console.log("Successfully synced all events to Google Calendar");
        return { success: true, message: "All events synced successfully" };

    } catch (error) {
        console.error("Failed to sync with Google Calendar:", error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
};

export { syncToGoogleCalendar };