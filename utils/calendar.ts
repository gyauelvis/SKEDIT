import { saveAs } from 'file-saver';
import { ScheduleEntry } from '@/types';
import { createEvents } from 'ics';

export function generateICS(schedule: ScheduleEntry[], semesterStart: Date, semesterEnd: Date) {
    const events = schedule.map((entry) => {
        const [startHour, startMinute] = entry.time.split('-')[0].split(':').map(Number);
        const [endHour, endMinute] = entry.time.split('-')[1].split(':').map(Number);

        // Calculate the first occurrence date
        const dayOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(entry.day);
        const firstOccurrence = new Date(semesterStart);
        firstOccurrence.setDate(semesterStart.getDate() + ((7 + dayOfWeek - semesterStart.getDay()) % 7));
        firstOccurrence.setHours(startHour, startMinute, 0, 0);

        // Calculate the last occurrence date
        const lastOccurrence = new Date(semesterEnd);
        lastOccurrence.setDate(semesterEnd.getDate() + ((7 + dayOfWeek - semesterEnd.getDay()) % 7));
        lastOccurrence.setHours(endHour, endMinute, 0, 0);

        return {
            title: entry.subject,
            start: [
                firstOccurrence.getFullYear(),
                firstOccurrence.getMonth() + 1,
                firstOccurrence.getDate(),
                startHour,
                startMinute,
            ] as [number, number, number, number, number],
            end: [
                firstOccurrence.getFullYear(),
                firstOccurrence.getMonth() + 1,
                firstOccurrence.getDate(),
                endHour,
                endMinute,
            ] as [number, number, number, number, number],
            location: entry.venue,
            description: `Course Code: ${entry.course_code}\nLecturer: ${entry.lecturer}`,
            recurrenceRule: `FREQ=WEEKLY;UNTIL=${lastOccurrence.getFullYear()}${String(lastOccurrence.getMonth() + 1).padStart(2, '0')}${String(lastOccurrence.getDate()).padStart(2, '0')}T${String(endHour).padStart(2, '0')}${String(endMinute).padStart(2, '0')}00Z`,
        };
    });

    return new Promise<string>((resolve, reject) => {
        createEvents(events, (error, value) => {
            if (error) {
                reject(error);
            } else {
                resolve(value);
            }
        });
    });
}

export async function downloadICS(schedule: ScheduleEntry[], semesterStart: Date, semesterEnd: Date) {
    try {
        const icsContent = await generateICS(schedule, semesterStart, semesterEnd);
        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        saveAs(blob, 'timetable.ics');
    } catch (error) {
        console.error('Error generating ICS file:', error);
    }
}

export function isValidDate(date: Date) {
    return date instanceof Date && !isNaN(date.getTime());
}

export function getSemesterDates(year: number, semester: number) {
    let start: Date;
    let end: Date;

    if (semester === 1) {
        start = new Date(year, 0, 1); // January 1
        end = new Date(year, 4, 31); // May 31
    } else if (semester === 2) {
        start = new Date(year, 5, 1); // June 1
        end = new Date(year, 11, 31); // December 31
    } else {
        throw new Error('Semester must be either 1 or 2');
    }

    return { start, end };
}