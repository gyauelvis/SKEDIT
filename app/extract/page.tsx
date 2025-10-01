'use client';

import { useState, useEffect, useContext } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/app/components/ui/dialog';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import { UserCircle, MapPin, Calendar, Download, Loader2, CheckCircle, AlertCircle, X } from 'lucide-react';
import { ExtractedDataContext } from '@/contexts';
import { ScheduleEntry, EditingCourse, TimeSlot, Course } from '@/types';
import { downloadICS } from '@/utils/calendar';
import { syncToGoogleCalendar } from '@/utils/sync';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

interface ToastProps {
    message: string;
    type: 'success' | 'error' | 'info' | 'loading';
    onClose: () => void;
}

const Toast = ({ message, type, onClose }: ToastProps) => {
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (type !== 'loading') {
                setIsVisible(false);
                setTimeout(onClose, 300);
            }
        }, type === 'success' ? 3000 : 5000);

        return () => clearTimeout(timer);
    }, [type, onClose]);

    const getIcon = () => {
        switch (type) {
            case 'success':
                return <CheckCircle className="w-5 h-5 text-green-600" />;
            case 'error':
                return <AlertCircle className="w-5 h-5 text-red-600" />;
            case 'loading':
                return <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />;
            default:
                return <AlertCircle className="w-5 h-5 text-blue-600" />;
        }
    };

    const getBackgroundColor = () => {
        switch (type) {
            case 'success':
                return 'bg-green-50 border-green-200';
            case 'error':
                return 'bg-red-50 border-red-200';
            case 'loading':
                return 'bg-blue-50 border-blue-200';
            default:
                return 'bg-gray-50 border-gray-200';
        }
    };

    return (
        <div
            className={`fixed top-4 right-4 z-50 p-4 rounded-lg border shadow-lg transition-all duration-300 max-w-sm ${getBackgroundColor()} ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
                }`}
        >
            <div className="flex items-start gap-3">
                {getIcon()}
                <p className="text-sm font-medium text-gray-900 flex-1">{message}</p>
                {type !== 'loading' && (
                    <button
                        onClick={() => {
                            setIsVisible(false);
                            setTimeout(onClose, 300);
                        }}
                        className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>
        </div>
    );
};

interface ToastState {
    id: string;
    message: string;
    type: 'success' | 'error' | 'info' | 'loading';
}

const TimetableConfirmation = () => {
    const [editingCourse, setEditingCourse] = useState<EditingCourse | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [timetableData, setTimetableData] = useState<TimeSlot[]>([]);
    const [toasts, setToasts] = useState<ToastState[]>([]);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    const { extractedData, setExtractedData, semesterDates } = useContext(ExtractedDataContext);
    const [scheduleData, setScheduleData] = useState<ScheduleEntry[]>(extractedData || []);
    const [providerToken, setProviderToken] = useState<string | null>(null);
    const { data: session, status } = useSession();
    const router = useRouter();

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const daysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

    const addToast = (message: string, type: 'success' | 'error' | 'info' | 'loading') => {
        const id = Date.now().toString();
        setToasts(prev => [...prev, { id, message, type }]);
        return id;
    };

    const removeToast = (id: string) => {
        setToasts(prev => prev.filter(toast => toast.id !== id));
    };

    const updateToast = (id: string, message: string, type: 'success' | 'error' | 'info' | 'loading') => {
        setToasts(prev => prev.map(toast =>
            toast.id === id ? { ...toast, message, type } : toast
        ));
    };

    useEffect(() => {
        if (status === 'unauthenticated') {
            router.push('/auth/login');
            return;
        } else if (status === 'authenticated' && !session) {
            router.push('/auth/login');
            return;
        } else {
            setProviderToken(session?.accessToken || null);
        }
    }, [status, router]);


    useEffect(() => {
        if (extractedData) setScheduleData(extractedData)
        else if (sessionStorage.getItem('extractedData')) {
            setExtractedData(JSON.parse(sessionStorage.getItem('extractedData')!))
        }
    }, [extractedData]);

    const downloadICSFnc = async () => {
        if (isDownloading) return;

        setIsDownloading(true);
        const toastId = addToast('Preparing calendar file for download...', 'loading');

        try {
            await downloadICS(scheduleData, semesterDates.start, semesterDates.end);
            updateToast(toastId, 'Calendar file downloaded successfully! Check your downloads folder.', 'success');
        } catch (error) {
            console.error('Download failed:', error);
            updateToast(toastId, 'Failed to download calendar file. Please try again.', 'error');
        } finally {
            setIsDownloading(false);
        }
    }

    const syncToGoogleCalendarFnc = async () => {
        if (isSyncing) return;

        if (!providerToken) {
            addToast('Please sign in to sync with Google Calendar', 'error');
            return;
        }

        setIsSyncing(true);
        const toastId = addToast('Syncing your timetable to Google Calendar...', 'loading');

        try {
            const result = await syncToGoogleCalendar(scheduleData, semesterDates.start, semesterDates.end, providerToken);

            if (result?.success) {
                updateToast(toastId, `Successfully synced ${scheduleData.length} events to Google Calendar!`, 'success');
            } else {
                updateToast(toastId, result?.error || 'Failed to sync with Google Calendar. Please try again.', 'error');
            }
        } catch (error) {
            console.error('Sync failed:', error);
            updateToast(toastId, 'Failed to sync with Google Calendar. Please check your connection and try again.', 'error');
        } finally {
            setIsSyncing(false);
        }
    }

    const courseColors = {
        'COE 457': { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200' },
        'COE 485': { bg: 'bg-green-50', text: 'text-green-800', border: 'border-green-200' },
        'COE 475': { bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
        'COE 453': { bg: 'bg-orange-50', text: 'text-orange-800', border: 'border-orange-200' },
        'COE 451': { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200' },
        'COE 497': { bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200' }
    };

    useEffect(() => {
        const convertToTimetableFormat = () => {
            const timeSlots = Array.from(new Set(scheduleData.map(entry => entry.time))).sort((a, b) => {
                const timeA = parseInt(a.split(':')[0]) + (a.includes('30') ? 0.5 : 0);
                const timeB = parseInt(b.split(':')[0]) + (b.includes('30') ? 0.5 : 0);
                return timeA - timeB;
            });

            const timetable: TimeSlot[] = timeSlots.map(timeSlot => ({
                time: timeSlot,
                courses: days.map(day => {
                    const entry = scheduleData.find(e => e.time === timeSlot && e.day === day);
                    if (entry) {
                        const colors = courseColors[entry.course_code as keyof typeof courseColors] ||
                            { bg: 'bg-gray-50', text: 'text-gray-800', border: 'border-gray-200' };

                        return {
                            id: `${entry.day}-${entry.time}-${entry.course_code}`,
                            code: entry.course_code,
                            name: entry.subject,
                            lecturer: entry.lecturer,
                            venue: entry.venue,
                            color: colors.bg,
                            textColor: colors.text,
                            borderColor: colors.border,
                            time: entry.time,
                            day: entry.day
                        };
                    }
                    return null;
                })
            }));

            setTimetableData(timetable);
        };

        convertToTimetableFormat();
    }, [scheduleData]);

    const handleEditCourse = (course: Course) => {
        setEditingCourse({
            id: course.id,
            code: course.code,
            name: course.name,
            lecturer: course.lecturer,
            venue: course.venue
        });
        setIsDialogOpen(true);
    };

    const handleSaveCourse = () => {
        if (!editingCourse) return;

        const toastId = addToast('Saving course changes...', 'loading');

        setTimetableData(prev =>
            prev.map(timeSlot => ({
                ...timeSlot,
                courses: timeSlot.courses.map(course =>
                    course?.id === editingCourse.id
                        ? {
                            ...course,
                            code: editingCourse.code,
                            name: editingCourse.name,
                            lecturer: editingCourse.lecturer,
                            venue: editingCourse.venue
                        }
                        : course
                )
            }))
        );

        // Update the original schedule data as well
        setScheduleData(prev => prev.map(entry => {
            if (`${entry.day}-${entry.time}-${entry.course_code}` === editingCourse.id) {
                return {
                    ...entry,
                    course_code: editingCourse.code,
                    subject: editingCourse.name,
                    lecturer: editingCourse.lecturer,
                    venue: editingCourse.venue
                };
            }
            return entry;
        }));

        setTimeout(() => {
            updateToast(toastId, 'Course details updated successfully!', 'success');
        }, 500);

        setIsDialogOpen(false);
        setEditingCourse(null);
    };

    const handleCancelEdit = () => {
        setIsDialogOpen(false);
        setEditingCourse(null);
    };

    const renderCourseBlock = (course: Course | null, timeIndex: number, dayIndex: number) => {
        if (!course) return null;

        return (
            <div className={`${course.color} ${course.borderColor} font-sans border rounded-lg p-2 sm:p-3 h-full flex flex-col justify-between shadow-none hover:shadow-sm transition-shadow cursor-pointer`}>
                <div className="space-y-1 sm:space-y-2">
                    <div>
                        <p className="font-semibold text-xs sm:text-sm text-gray-900 leading-tight">{course.code}</p>
                        <p className="text-xs sm:text-sm text-gray-700 leading-tight">{course.name}</p>
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center text-xs text-gray-600">
                            <UserCircle size={12} className="mr-1 flex-shrink-0" />
                            <span className="truncate">{course.lecturer}</span>
                        </div>
                        {course.venue && (
                            <div className="flex items-center text-xs text-gray-600">
                                <MapPin size={12} className="mr-1 flex-shrink-0" />
                                <span className="truncate">{course.venue}</span>
                            </div>
                        )}
                    </div>
                </div>
                <Button
                    onClick={() => handleEditCourse(course)}
                    variant="ghost"
                    size="sm"
                    className={`${course.textColor} self-end mt-1 sm:mt-2 h-6 px-2 text-xs font-medium hover:bg-white/80`}
                >
                    Edit
                </Button>
            </div>
        );
    };

    const renderMobileLayout = () => (
        <div className="space-y-6">
            {timetableData.map((timeSlot, timeIndex) => (
                <div key={timeSlot.time} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                    <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                        <h3 className="font-semibold text-gray-900">{timeSlot.time}</h3>
                    </div>
                    <div className="p-4 space-y-4">
                        {timeSlot.courses.map((course, dayIndex) => {
                            if (!course) return null;
                            return (
                                <div key={`${timeIndex}-${dayIndex}`} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium text-gray-500">{days[dayIndex]}</span>
                                    </div>
                                    {renderCourseBlock(course, timeIndex, dayIndex)}
                                </div>
                            );
                        })}
                        {timeSlot.courses.every(course => course === null) && (
                            <p className="text-sm text-gray-500 text-center py-4">No classes scheduled</p>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <div className="bg-gray-50 min-h-screen p-2 sm:p-4">
            {/* Toast Container */}
            <div className="fixed top-4 right-4 z-50 space-y-2">
                {toasts.map((toast) => (
                    <Toast
                        key={toast.id}
                        message={toast.message}
                        type={toast.type}
                        onClose={() => removeToast(toast.id)}
                    />
                ))}
            </div>

            <div className="bg-white border border-gray-200 p-4 sm:p-6 lg:p-8 rounded-xl shadow-none w-full max-w-7xl mx-auto">
                <h1 className="text-2xl font-sans sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8">
                    Confirm Your Timetable
                </h1>

                <div className="hidden sm:block">
                    <div className="overflow-x-auto">
                        <div className="min-w-[600px]">
                            <div className="grid grid-cols-6 gap-0 border border-gray-200 rounded-lg overflow-hidden">
                                {/* Header row */}
                                <div className="bg-gray-50 border-b border-gray-200"></div>
                                {days.map((day, index) => (
                                    <div
                                        key={day}
                                        className={`bg-gray-50 border-b border-gray-200 p-2 md:p-3 text-center text-sm font-semibold text-gray-700 ${index < days.length - 1 ? 'border-r border-gray-200' : ''
                                            }`}
                                    >
                                        <span className="hidden md:inline">{day}</span>
                                        <span className="md:hidden">{daysShort[index]}</span>
                                    </div>
                                ))}

                                {/* Time slots and course blocks */}
                                {timetableData.map((timeSlot, timeIndex) => (
                                    <div key={timeSlot.time} className="contents">
                                        <div className="bg-gray-50 border-r border-gray-200 p-2 md:p-3 text-center text-sm font-medium text-gray-600 flex items-center justify-center">
                                            {timeSlot.time}
                                        </div>
                                        {timeSlot.courses.map((course, dayIndex) => (
                                            <div
                                                key={`${timeIndex}-${dayIndex}`}
                                                className={`p-1 md:p-2 min-h-[100px] md:min-h-[120px] ${dayIndex < days.length - 1 ? 'border-r border-gray-200' : ''
                                                    } ${timeIndex < timetableData.length - 1 ? 'border-b border-gray-200' : ''
                                                    }`}
                                            >
                                                {renderCourseBlock(course, timeIndex, dayIndex)}
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="sm:hidden">
                    {renderMobileLayout()}
                </div>

                <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <Button variant="outline" className="w-full sm:w-auto text-gray-700 font-medium order-2 sm:order-1">
                        Back to Upload
                    </Button>
                    <div className='flex flex-col sm:flex-row gap-2 w-full sm:w-auto order-1 sm:order-2'>
                        <Button
                            onClick={downloadICSFnc}
                            variant={'secondary'}
                            className="w-full cursor-pointer sm:w-auto flex items-center font-medium order-1 sm:order-2"
                            disabled={isDownloading}
                        >
                            {isDownloading ? (
                                <Loader2 size={16} className="mr-2 animate-spin" />
                            ) : (
                                <Download size={16} className="mr-2" />
                            )}
                            {isDownloading ? 'Downloading...' : 'Download ICS'}
                        </Button>
                        <Button
                            onClick={syncToGoogleCalendarFnc}
                            className="w-full sm:w-auto cursor-pointer flex items-center font-medium order-1 sm:order-2"
                            disabled={isSyncing}
                        >
                            {isSyncing ? (
                                <Loader2 size={16} className="mr-2 animate-spin" />
                            ) : (
                                <Calendar size={16} className="mr-2" />
                            )}
                            {isSyncing ? 'Syncing...' : 'Sync to Calendar'}
                        </Button>
                    </div>
                </div>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="w-[95vw] max-w-[425px] mx-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Course Details</DialogTitle>
                    </DialogHeader>
                    {editingCourse && (
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="course-code">Course Code</Label>
                                <Input
                                    id="course-code"
                                    value={editingCourse.code}
                                    onChange={(e) => setEditingCourse({ ...editingCourse, code: e.target.value })}
                                    placeholder="e.g., COE 457"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="course-name">Course Name</Label>
                                <Input
                                    id="course-name"
                                    value={editingCourse.name}
                                    onChange={(e) => setEditingCourse({ ...editingCourse, name: e.target.value })}
                                    placeholder="e.g., Software Engineering"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="lecturer">Lecturer</Label>
                                <Input
                                    id="lecturer"
                                    value={editingCourse.lecturer}
                                    onChange={(e) => setEditingCourse({ ...editingCourse, lecturer: e.target.value })}
                                    placeholder="e.g., H. Nunoo-Mensah"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="venue">Venue</Label>
                                <div className="relative">
                                    <MapPin size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
                                    <Input
                                        id="venue"
                                        value={editingCourse.venue}
                                        onChange={(e) => setEditingCourse({ ...editingCourse, venue: e.target.value })}
                                        placeholder="e.g., 304"
                                        className="pl-10"
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                    <DialogFooter className="flex flex-col sm:flex-row gap-2">
                        <Button variant="outline" onClick={handleCancelEdit} className="w-full sm:w-auto">
                            Cancel
                        </Button>
                        <Button onClick={handleSaveCourse} className="w-full sm:w-auto">
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default TimetableConfirmation;