import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from "@google/genai";


export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get('pdf');
        const department = formData.get('department');
        const level = formData.get('level');

        console.log('Received form data:', {
            file,
            department,
            level
        }); 
        
        if (!file) {
            return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
        }
        if (!department || !level) {
            return NextResponse.json({ error: 'Department and level are required' }, { status: 400 });
        }

        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'Invalid file format' }, { status: 400 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        
        let fullText = '';
        
        try {
            const pdfParse = (await import('pdf-parse')).default;
            const pdfData = await pdfParse(buffer);
            
            fullText = pdfData.text;
        } catch (pdfError) {
            console.error('PDF parsing error:', pdfError);
            return NextResponse.json({ 
                error: 'Failed to parse PDF content',
                details: pdfError instanceof Error ? pdfError.message : 'Unknown PDF parsing error'
            }, { status: 500 });
        }

        const relevantText = await extractRelevantSection(fullText, department as string, level as string);

        if (!relevantText) {
            return NextResponse.json({ error: 'No relevant timetable section found' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            data: {
                department,
                level,
                fullTextLength: fullText.length,
                relevantTextLength: fullText.length,
                relevantText: relevantText
            },
            rawText: fullText
        });

    } catch (error) {
        console.error('Error processing PDF:', error);
        return NextResponse.json({ 
            error: 'Failed to process PDF',
            details: error instanceof Error ? error.message : 'Unknown error'
        }, { status: 500 });
    }
}


async function extractRelevantSection(fullText: string, department: string, level: string) {
    const prompt = `
    You are an assistant that extracts and structures timetables.

    Task:
    - Extract the timetable section for the ${department} department, level ${level}, from the following college timetable text.
    - Identify rows or entries that belong specifically to this department and level.
    - For each class entry, capture: day, time (start–end if available), subject, course code, lecturer, and venue.

    Return the result strictly as a JSON array matching the schema provided. Do not include any extra text, notes, or explanations.

    Full timetable text:
    ${fullText}`;


    try {
        const ai = new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY});

        const response = await ai.models.generateContent({
            model: "gemini-2.5-pro",
            contents: prompt,
            config: {
                responseMimeType:'application/json',
                responseJsonSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            day: { type: Type.STRING },
                            time: { type: Type.STRING },
                            subject: { type: Type.STRING },
                            course_code: { type: Type.STRING },
                            lecturer: { type: Type.STRING },
                            venue: { type: Type.STRING },
                        },
                        propertyOrdering: ['day', 'time', 'subject', 'course_code', 'lecturer', 'venue'],
                        required: ['day', 'time', 'subject', 'course_code', 'lecturer', 'venue'],
                        additionalProperties: false
                    }
                },
            maxOutputTokens: 10000,
            temperature: 0.1,
            }
        })
        if (!response?.candidates?.[0]?.content?.parts?.[0]?.text) {
            throw new Error('Invalid response format from AI');
        }

        return JSON.parse(response.candidates[0].content.parts[0].text);


    } catch (error) {
        console.error('Error extracting relevant section:', error);
        return simpleTextExtraction(fullText, department, level);
    }
}

function simpleTextExtraction(text: string, department: string, level: string) {
    const lines = text.split('\n');
    const relevantLines = [];
    let capturing = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].toLowerCase();

        if (line.includes(department.toLowerCase()) &&
            (line.includes(level) || line.includes(`year ${level}`) || line.includes(`level ${level}`))) {
            capturing = true;
        }

        if (capturing && line.includes('department') && !line.includes(department.toLowerCase())) {
            break;
        }

        if (capturing) {
            relevantLines.push(lines[i]);
        }
    }

    return relevantLines.join('\n');
}

// async function structureTimetableData(text: string, department: string, level: string) {
//     const prompt = `
//     Parse this timetable text and extract structured schedule information.
    
//     Return a JSON object with the following structure:
//     {
//       "department": "${department}",
//       "level": "${level}",
//       "schedule": [
//         {
//           "day": "Monday",
//           "time": "9:00-10:00",
//           "subject": "Mathematics",
//           "course_code": "MATH101",
//           "lecturer": "Dr. Smith",
//           "venue": "Room 101",
//           "type": "Lecture"
//         }
//       ]
//     }
    
//     Extract all time slots, subjects, lecturers, venues, and session types (Lecture, Tutorial, Lab, etc.).
//     Handle various time formats (9:00AM, 0900, 9-10, etc.).
    
//     Timetable text:
//     ${text}
//   `;

//     try {
//         const response = await openai.chat.completions.create({
//             model: "gpt-3.5-turbo",
//             messages: [{ role: "user", content: prompt }],
//             max_tokens: 3000,
//         });

//         const structuredText = response.choices[0].message.content;

//         try {
//             return JSON.parse(structuredText || '{}');
//         } catch {
//             const jsonMatch = structuredText?.match(/\{[\s\S]*\}/);
//             if (jsonMatch) {
//                 return JSON.parse(jsonMatch[0]);
//             }
//             throw new Error('Could not parse structured data');
//         }

//     } catch (error) {
//         console.error('Error structuring timetable data:', error);
//         return {
//             department,
//             level,
//             schedule: [],
//             error: 'Failed to structure timetable data'
//         };
//     }
// }