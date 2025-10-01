'use client';

import { useState, useEffect, useRef, DragEvent, ChangeEvent, useContext } from 'react';
import { Upload, Calendar, GraduationCap, Sparkles, TimerIcon, LucideTimer, CheckCircle, AlertCircle, X, RefreshCw, Eye } from 'lucide-react';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { Label } from '@/app/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/app/components/ui/select';
import { Badge } from '@/app/components/ui/badge';
import { Progress } from '@/app/components/ui/progress';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { ExtractedDataContext } from '@/contexts';
import { ScheduleEntry } from '@/types';

export interface UserType {
  email?: string | null | undefined,
  name?: string | null | undefined,
  image?: string | null | undefined
}

interface TimetableResponse {
  success: boolean;
  data: {
    department: string;
    level: string;
    fullTextLength: number;
    relevantTextLength: number;
    relevantText: object;
  };
  rawText: string;
}

interface ErrorInterface {
  error: string;
  details?: string;
}

// Toast Component
interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  onClose: () => void;
}

const Toast = ({ message, type, onClose }: ToastProps) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 300);
    }, 4000);

    return () => clearTimeout(timer);
  }, [onClose]);

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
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
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-blue-50 border-blue-200';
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
        <button
          onClick={() => {
            setIsVisible(false);
            setTimeout(onClose, 300);
          }}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// Processing Modal Component
interface ProcessingModalProps {
  isOpen: boolean;
  progress: number;
  currentStep: string;
  onCancel?: () => void;
}

const ProcessingModal = ({ isOpen, progress, currentStep, onCancel }: ProcessingModalProps) => {
  if (!isOpen) return null;

  const steps = [
    'Uploading document...',
    'Reading PDF content...',
    'Analyzing timetable structure...',
    'Extracting schedule data...',
    'Organizing courses...',
    'Finalizing results...'
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl p-6 max-w-md w-full mx-auto shadow-2xl">
        <div className="text-center mb-6">
          <div className="mx-auto mb-4 w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <RefreshCw className="w-8 h-8 text-primary animate-spin" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Processing Your Timetable</h3>
          <p className="text-gray-600 text-sm">This may take a few moments...</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-gray-700">{currentStep}</span>
              <span className="text-gray-500">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          <div className="space-y-2 max-h-32 overflow-y-auto">
            {steps.map((step, index) => {
              const stepProgress = (index + 1) / steps.length * 100;
              const isCompleted = progress > stepProgress;
              const isCurrent = currentStep === step;

              return (
                <div key={index} className={`flex items-center text-xs p-2 rounded transition-colors ${isCurrent ? 'bg-primary/10 text-primary' :
                    isCompleted ? 'bg-green-50 text-green-700' : 'text-gray-400'
                  }`}>
                  <div className={`w-2 h-2 rounded-full mr-2 ${isCompleted ? 'bg-green-500' :
                      isCurrent ? 'bg-primary animate-pulse' : 'bg-gray-300'
                    }`} />
                  {step}
                  {isCompleted && <CheckCircle className="w-3 h-3 ml-auto text-green-500" />}
                </div>
              );
            })}
          </div>
        </div>

        {onCancel && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={onCancel} size="sm">
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

const UploadTimetablePage = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [department, setDepartment] = useState<string>('');
  const [level, setLevel] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [toasts, setToasts] = useState<Array<{ id: string, message: string, type: 'success' | 'error' | 'info' | 'warning' }>>([]);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: session, status } = useSession();
  const router = useRouter();
  const [user, setUser] = useState<UserType | undefined>(session?.user);
  const { setExtractedData, semesterDates, setSemesterDates } = useContext(ExtractedDataContext);

  const addToast = (message: string, type: 'success' | 'error' | 'info' | 'warning') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/login');
      return;
    }
  }, [status, router]);

  useEffect(() => {
    if (session?.user) {
      setUser(session.user as UserType);
    } else {
      setUser(undefined);
    }
  }, [session]);

  const departments = [
    'Computer Engineering',
    'Electrical Engineering',
    'Civil Engineering',
    'Mechanical Engineering',
    'Chemical Engineering',
    'Petroleum Engineering',
    'Petrochemical Engineering',
    'Geological Engineering',
    'Agricultural Engineering',
    'Industrial Engineering',
    'Materials Engineering',
    'Telecommunication Engineering',
    'Biomedical Engineering',
  ];

  const levels = ['100', '200', '300', '400'];

  const validateFile = (file: File): { isValid: boolean; message?: string } => {
    if (!file.type.includes('pdf')) {
      return { isValid: false, message: 'Please select a PDF file only.' };
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      return { isValid: false, message: 'File size must be less than 10MB.' };
    }

    return { isValid: true };
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.isValid) {
      addToast(validation.message!, 'error');
      return;
    }

    setSelectedFile(file);
    addToast('File selected successfully!', 'success');

    // Create file preview URL
    const url = URL.createObjectURL(file);
    setFilePreview(url);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    handleFileSelect(file);
  };

  const handleUploadBoxClick = () => {
    fileInputRef.current?.click();
  };

  const preventDefaults = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    preventDefaults(e);
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    preventDefaults(e);
    setIsDragOver(false);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    preventDefaults(e);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    preventDefaults(e);
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const simulateProgress = () => {
    const steps = [
      { step: 'Uploading document...', duration: 1000 },
      { step: 'Reading PDF content...', duration: 1500 },
      { step: 'Analyzing timetable structure...', duration: 2000 },
      { step: 'Extracting schedule data...', duration: 1800 },
      { step: 'Organizing courses...', duration: 1200 },
      { step: 'Finalizing results...', duration: 800 }
    ];

    let currentProgress = 0;
    let stepIndex = 0;

    const progressInterval = setInterval(() => {
      if (stepIndex < steps.length) {
        const step = steps[stepIndex];
        setCurrentStep(step.step);

        const stepIncrement = 100 / steps.length;
        const targetProgress = (stepIndex + 1) * stepIncrement;

        if (currentProgress < targetProgress) {
          currentProgress += 2;
          setProgress(Math.min(currentProgress, targetProgress));
        } else {
          stepIndex++;
        }
      } else {
        clearInterval(progressInterval);
      }
    }, 100);

    return () => clearInterval(progressInterval);
  };

  const handleExtractTimetable = async () => {
    if (!selectedFile) {
      addToast('Please select a PDF file.', 'error');
      return;
    }
    if (!department || !level) {
      addToast('Please select both department and level.', 'error');
      return;
    }
    if (!semesterDates.start || !semesterDates.end) {
      addToast('Please select semester start and end dates.', 'error');
      return;
    }

    setIsLoading(true);
    setProgress(0);

    const cleanup = simulateProgress();

    const formData = new FormData();
    formData.append('pdf', selectedFile);
    formData.append('department', department);
    formData.append('level', level);

    try {
      const response = await fetch('/api/pdf', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json() as TimetableResponse | ErrorInterface;

      if (typeof data === 'object' && 'success' in data && data.success) {
        setProgress(100);
        setCurrentStep('Complete!');

        setTimeout(() => {
          setExtractedData(data.data.relevantText as ScheduleEntry[]);
          sessionStorage.setItem('extractedData', JSON.stringify(data.data.relevantText));
          addToast('Timetable extracted successfully!', 'success');
          router.push('/extract');
        }, 1000);
      } else if (typeof data === 'object' && 'error' in data) {
        throw new Error(data.error || 'Failed to extract timetable');
      }
    } catch (error) {
      cleanup();
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      addToast(`Extraction failed: ${errorMessage}`, 'error');
      setProgress(0);
      setCurrentStep('');
    } finally {
      setTimeout(() => {
        setIsLoading(false);
        setProgress(0);
        setCurrentStep('');
      }, 1000);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (filePreview) {
      URL.revokeObjectURL(filePreview);
      setFilePreview(null);
    }
    addToast('File removed', 'info');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-background via-background to-muted/20">
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-40 space-y-2">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>

      {/* Processing Modal */}
      <ProcessingModal
        isOpen={isLoading}
        progress={progress}
        currentStep={currentStep}
      />

      <main className="container py-16">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold tracking-tight mb-2">
            {user && user.name && `Welcome back, ${user.name.split(' ')[0]}! 👋`}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Ready to organize your academic schedule? Let's extract your timetable and sync with your google calendar.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <Card className="overflow-hidden shadow-none border-none">
            <CardContent className="space-y-6">
              <div
                className={`relative group cursor-pointer transition-all duration-300 ${isDragOver ? 'scale-[1.02]' : 'hover:scale-[1.01]'
                  }`}
                onClick={!selectedFile ? handleUploadBoxClick : undefined}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <div className={`
                  relative overflow-hidden rounded-xl border-2 border-dashed p-12 text-center transition-all duration-300
                  ${isDragOver
                    ? 'border-primary bg-primary/5 shadow-lg'
                    : selectedFile
                      ? 'border-green-300 bg-green-50'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                  }
                `}>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  <div className="relative z-10">
                    <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full transition-all duration-300 ${selectedFile
                        ? 'bg-green-100 scale-110'
                        : isDragOver
                          ? 'bg-primary/20 scale-110'
                          : 'bg-muted group-hover:bg-primary/10 group-hover:scale-105'
                      }`}>
                      {selectedFile ? (
                        <CheckCircle className="h-8 w-8 text-green-600" />
                      ) : (
                        <Upload className="h-8 w-8 text-muted-foreground group-hover:text-primary" />
                      )}
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xl font-semibold">
                        {selectedFile ? 'File Ready for Processing!' : 'Drop your timetable file here'}
                      </h3>

                      {selectedFile ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-center gap-2">
                            <Badge variant="secondary" className="px-3 py-1">
                              📄 {selectedFile.name}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={removeFile}
                              className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {formatFileSize(selectedFile.size)} • PDF Document
                          </p>
                          {filePreview && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(filePreview, '_blank')}
                              className="mt-2"
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              Preview File
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-muted-foreground">
                            Drag and drop your PDF file here, or click to browse
                          </p>
                          <div className="flex items-center justify-center space-x-1 text-sm text-muted-foreground">
                            <span>PDF files only</span>
                            <span>•</span>
                            <span>Max 10MB</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={handleFileInputChange}
                />
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Department Select */}
                <div className="space-y-2">
                  <Label htmlFor="department" className="text-sm font-medium flex items-center space-x-1">
                    <GraduationCap className="h-4 w-4" />
                    <span>Department</span>
                  </Label>
                  <Select value={department} onValueChange={(value) => {
                    setDepartment(value);
                    addToast('Department selected', 'info');
                  }}>
                    <SelectTrigger className="h-12 w-full">
                      <SelectValue placeholder="Choose your department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept} value={dept}>
                          {dept}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Level Select */}
                <div className="space-y-2">
                  <Label htmlFor="level" className="text-sm font-medium flex items-center space-x-1">
                    <Calendar className="h-4 w-4" />
                    <span>Academic Level</span>
                  </Label>
                  <Select value={level} onValueChange={(value) => {
                    setLevel(value);
                    addToast('Academic level selected', 'info');
                  }}>
                    <SelectTrigger className="h-12 w-full">
                      <SelectValue placeholder="Select your level" />
                    </SelectTrigger>
                    <SelectContent>
                      {levels.map((lvl) => (
                        <SelectItem key={lvl} value={lvl}>
                          Level {lvl}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="semesterStart" className="text-sm font-medium flex items-center space-x-1">
                    <TimerIcon className="h-4 w-4 text-primary" />
                    <span>Semester Start</span>
                  </Label>
                  <div className="relative group">
                    <input
                      type="date"
                      id="semesterStart"
                      value={semesterDates?.start.toISOString().split('T')[0]}
                      onChange={(e) => {
                        setSemesterDates({
                          ...semesterDates,
                          start: new Date(e.target.value)
                        });
                        addToast('Semester start date set', 'info');
                      }}
                      className="h-12 w-full px-3 py-2 bg-background border border-input rounded-md text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 hover:border-primary/50"
                      placeholder="Select start date"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="semesterEnd" className="text-sm font-medium flex items-center space-x-1">
                    <LucideTimer className="h-4 w-4" />
                    <span>Semester End</span>
                  </Label>
                  <div className="relative">
                    <input
                      type="date"
                      id="semesterEnd"
                      value={semesterDates.end.toISOString().split('T')[0]}
                      onChange={(e) => {
                        setSemesterDates({
                          ...semesterDates,
                          end: new Date(e.target.value)
                        });
                        addToast('Semester end date set', 'info');
                      }}
                      className="h-12 w-full px-3 py-2 bg-background border border-input rounded-md text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 hover:border-primary/50"
                      placeholder="Select end date"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-4">
                <Button
                  onClick={handleExtractTimetable}
                  disabled={!selectedFile || !department || !level || isLoading || !semesterDates.start || !semesterDates.end}
                  className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 transition-all duration-300 transform hover:scale-[1.02] disabled:hover:scale-100 disabled:opacity-50"
                  size="lg"
                >
                  <div className="flex items-center space-x-2">
                    <Sparkles className="h-5 w-5" />
                    <span>Extract My Timetable</span>
                  </div>
                </Button>
              </div>

              {/* Form Completion Indicator */}
              {(selectedFile || department || level || semesterDates.start || semesterDates.end) && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Form Completion</span>
                    <span className="text-sm text-gray-500">
                      {[selectedFile, department, level, semesterDates.start, semesterDates.end].filter(Boolean).length}/5
                    </span>
                  </div>
                  <Progress
                    value={([selectedFile, department, level, semesterDates.start, semesterDates.end].filter(Boolean).length / 5) * 100}
                    className="h-2"
                  />
                  <div className="grid grid-cols-5 gap-2 mt-3">
                    {[
                      { label: 'File', completed: !!selectedFile },
                      { label: 'Dept', completed: !!department },
                      { label: 'Level', completed: !!level },
                      { label: 'Start', completed: !!semesterDates.start },
                      { label: 'End', completed: !!semesterDates.end }
                    ].map((item, index) => (
                      <div key={index} className={`text-xs text-center p-1 rounded ${item.completed ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                        {item.completed ? '✓' : '○'} {item.label}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-muted/30 mt-16">
        <div className="container py-8 text-center">
          <Button
            variant={'link'}
            onClick={() => {
              signOut({ callbackUrl: '/auth/login', redirect: true });
            }}
          >
            Logout
          </Button>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} SkedIt. Crafted with ❤️ for students in KNUST.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default UploadTimetablePage;