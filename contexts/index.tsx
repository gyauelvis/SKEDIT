'use client';

import { createContext, useState } from "react";
import { ScheduleEntry } from "@/types";

export const ExtractedDataContext = createContext<{
    extractedData: ScheduleEntry[] | null;
    setExtractedData: (data: ScheduleEntry[] | null) => void;
    semesterDates: { start: Date; end: Date };
    setSemesterDates: (dates: { start: Date; end: Date }) => void;
}>({
    extractedData: null,
    setExtractedData: () => { },
    semesterDates: { start: new Date(), end: new Date(new Date().setMonth(new Date().getMonth() + 4)) },
    setSemesterDates: () => { }
});


export const ExtractedDataProvider = ({ children }: { children: React.ReactNode }) => {
    const [extractedData, setExtractedData] = useState<ScheduleEntry[] | null>(null);
    const [semesterDates, setSemesterDates] = useState<{ start: Date; end: Date }>({
        start: new Date(),
        end: new Date(new Date().setMonth(new Date().getMonth() + 4)) 
    });

    return (
        <ExtractedDataContext.Provider value={{ extractedData, setExtractedData, semesterDates, setSemesterDates }}>
            {children}
        </ExtractedDataContext.Provider>
    );
}