
export interface ScheduleEntry {
    day: string;
    time: string;
    subject: string;
    course_code: string;
    lecturer: string;
    venue: string;
}

export interface Course {
    id: string;
    code: string;
    name: string;
    lecturer: string;
    venue: string;
    color: string;
    textColor: string;
    borderColor: string;
    time: string;
    day: string;
}

export interface TimeSlot {
    time: string;
    courses: (Course | null)[];
}

export interface EditingCourse {
    id: string;
    code: string;
    name: string;
    lecturer: string;
    venue: string;
}