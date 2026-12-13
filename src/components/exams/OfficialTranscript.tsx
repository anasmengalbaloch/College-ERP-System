import { Building2 } from "lucide-react";
import type { AcademicSession, DegreeProgram } from "@/features/college-structure/types";
import type { OfficialTranscriptView } from "@/features/exams/service";
import type { StudentRecord } from "@/features/students/types";
import type { Institution } from "@/types/erp";

const SEMESTER_ORDINALS = [
  "FIRST",
  "SECOND",
  "THIRD",
  "FOURTH",
  "FIFTH",
  "SIXTH",
  "SEVENTH",
  "EIGHTH",
];

export function OfficialTranscript({
  institution,
  student,
  program,
  session,
  transcript,
  issuedOn,
}: {
  institution: Institution;
  student: StudentRecord;
  program: DegreeProgram;
  session: AcademicSession | undefined;
  transcript: OfficialTranscriptView;
  issuedOn: string;
}) {
  const isIntermediate = program.degreeLevel === "INTERMEDIATE";
  const isFourYear =
    !isIntermediate &&
    (program.durationYears >= 4 || program.totalSemesters > 4);
  const transcriptNumber = student.rollNumber.match(/\d{3}$/)?.[0] ?? "—";
  const terms = transcript.semesters;
  const repeatedCourses = terms.some((term) =>
    term.courses.some((course) => course.isRepeat),
  );
  const sessionTitle = session?.title ?? session?.code ?? "—";
  const programTitle = isIntermediate
    ? `${program.name} (INTERMEDIATE)`
    : `${program.name} (${program.durationYears} YEAR'S PROGRAM)`;

  return (
    <div className="overflow-x-auto">
      <div
        data-print-content="true"
        className="mx-auto w-[194mm] border-2 border-black bg-white p-[2mm] text-black"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
      >
        <div className="grid grid-cols-[17mm_1fr_25mm] items-center gap-1 border-b border-black pb-1">
          <div className="flex h-[16mm] w-[16mm] items-center justify-center overflow-hidden rounded-full border border-slate-400">
            {institution.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={institution.logoUrl}
                alt={`${institution.name} logo`}
                className="h-full w-full object-contain"
              />
            ) : (
              <Building2 className="h-8 w-8 text-slate-500" />
            )}
          </div>
          <div className="pt-1 text-center">
            <h1 className="text-[11pt] leading-tight font-bold uppercase">
              {institution.name}
            </h1>
            <h2 className="mt-0.5 text-[12pt] leading-tight font-bold underline">
              STUDENT TRANSCRIPT
            </h2>
            <p className="mt-0.5 text-[9pt] leading-tight font-bold uppercase">
              {programTitle}
            </p>
          </div>
          <div className="grid grid-cols-2 self-start border border-black text-center text-[8pt]">
            <strong className="border-r border-black px-1">T.No</strong>
            <strong className="px-1">{transcriptNumber}</strong>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_2.2fr_1.7fr] border-b border-black text-[8pt]">
          <TranscriptIdentity label="Roll No." value={student.rollNumber} />
          <TranscriptIdentity
            label="Reg:No."
            value={student.registrationNumber}
          />
          <TranscriptIdentity label="Session" value={sessionTitle} />
        </div>
        <div className="grid grid-cols-2 border-b border-black text-[8pt]">
          <TranscriptIdentity label="Name" value={student.fullName} />
          <TranscriptIdentity label="Father's Name" value={student.fatherName} />
        </div>

        {isFourYear ? (
          <div className="mt-1 grid grid-cols-2 gap-x-2">
            {[
              terms.filter((term) => term.semesterNumber % 2 === 1),
              terms.filter((term) => term.semesterNumber % 2 === 0),
            ].map(
              (columnTerms, columnIndex) => (
                <table
                  key={columnIndex}
                  className="w-full table-fixed border-collapse text-[6.5pt] leading-tight"
                >
                  <TranscriptTableHead fourYear intermediate={false} />
                  <tbody>
                    {columnTerms.map((term) => (
                      <TranscriptSemesterRows
                        key={term.semesterNumber}
                        semester={term}
                        fourYear
                        intermediate={false}
                      />
                    ))}
                  </tbody>
                </table>
              ),
            )}
          </div>
        ) : (
          <table className="mt-1 w-full table-fixed border-collapse text-[8pt] leading-tight">
            <TranscriptTableHead
              fourYear={false}
              intermediate={isIntermediate}
            />
            <tbody>
              {terms.map((term) => (
                <TranscriptSemesterRows
                  key={term.semesterNumber}
                  semester={term}
                  fourYear={false}
                  intermediate={isIntermediate}
                />
              ))}
            </tbody>
          </table>
        )}

        <div
          className={`mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 ${
            isFourYear ? "text-[7pt]" : "text-[8pt]"
          }`}
        >
          {isIntermediate ? (
            <>
              <TranscriptSummary
                label="TOTAL MARKS"
                value={transcript.totalMarks}
              />
              <TranscriptSummary
                label="MARKS OBTAINED"
                value={transcript.obtainedMarks}
              />
              <TranscriptSummary
                label="PERCENTAGE"
                value={
                  transcript.percentage === null
                    ? "—"
                    : `${transcript.percentage}%`
                }
              />
              <TranscriptSummary label="RESULT" value={transcript.remarks} />
            </>
          ) : (
            <>
              <TranscriptSummary
                label={isFourYear ? "T.Marks:" : "TOTAL."}
                value={transcript.totalMarks}
              />
              <TranscriptSummary
                label={isFourYear ? "Obt.Marks:" : "OBTAINED."}
                value={transcript.obtainedMarks}
              />
              <TranscriptSummary
                label={isFourYear ? "%" : "% AGE."}
                value={
                  transcript.percentage === null
                    ? "—"
                    : `${transcript.percentage}%`
                }
              />
              <TranscriptSummary
                label="GRADE."
                value={transcript.overallGrade ?? "—"}
              />
              <TranscriptSummary
                label="CGPA."
                value={transcript.cumulativeCgpa.toFixed(1)}
              />
            </>
          )}
        </div>

        <p
          className={`mt-1 border-b border-black pb-1 ${
            isFourYear ? "text-[7pt]" : "text-[8pt]"
          }`}
        >
          <strong>Remarks:</strong>{" "}
          {isIntermediate
            ? transcript.remarks
            : transcript.remarks === "FAIL"
            ? `Fail in: ${transcript.failedCourses.join(", ")}`
            : transcript.remarks}
        </p>

        <div
          className={`mt-4 grid grid-cols-3 gap-3 text-center ${
            isFourYear ? "text-[7pt]" : "text-[8pt]"
          }`}
        >
          <div className="pt-2">
            <div className="border-t border-black pt-1 font-bold">
              Prepared &amp; Checked By
            </div>
          </div>
          <div className="pt-2">
            <div className="border-t border-black pt-1 font-bold">
              Principal {institution.code}
            </div>
          </div>
          <div className="pt-2">
            <div className="border-t border-black pt-1 font-bold">
              Controller of Examination
            </div>
            <p className="mt-1">
              Issued by Examinations (
              {isIntermediate ? "Annual Examination Cell" : "Semester Cell"})
            </p>
          </div>
        </div>

        <div
          className={`mt-2 grid grid-cols-3 items-end gap-2 ${
            isFourYear ? "text-[6pt]" : "text-[7pt]"
          }`}
        >
          <span>Date of Issue: {issuedOn}</span>
          <strong className="text-center">
            Duplicate Copy: Issued For Specific Purpose
          </strong>
          <span className="text-right">Errors and Omissions Excepted.</span>
        </div>
        {repeatedCourses && (
          <p className={`mt-0.5 ${isFourYear ? "text-[6pt]" : "text-[7pt]"}`}>
            * Repeated/Improved Marks
          </p>
        )}
      </div>
    </div>
  );
}

function TranscriptIdentity({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-1 border-r border-black px-1 py-0.5 last:border-r-0">
      <span className="shrink-0">{label}</span>
      <strong className="min-w-0 flex-1 truncate text-center">{value}</strong>
    </div>
  );
}

function TranscriptTableHead({
  fourYear,
  intermediate,
}: {
  fourYear: boolean;
  intermediate: boolean;
}) {
  return (
    <thead>
      <tr className="text-center font-bold uppercase">
        {!fourYear && <th className="w-[6%]">S/No.</th>}
        <th
          className={
            intermediate ? "w-[14%]" : fourYear ? "w-[16%]" : "w-[12%]"
          }
        >
          Course Code
        </th>
        <th
          className={
            intermediate ? "w-[48%]" : fourYear ? "w-[32%]" : "w-[31%]"
          }
        >
          Course Title
        </th>
        {!intermediate && (
          <th className={fourYear ? "w-[8%]" : "w-[9%]"}>Cr.Hrs</th>
        )}
        {fourYear ? (
          <>
            <th className="w-[9%]">Max</th>
            <th className="w-[10%]">Obt</th>
            <th className="w-[10%]">Grade</th>
            <th className="w-[9%]">G.P.</th>
          </>
        ) : intermediate ? (
          <>
            <th className="w-[16%]">Max Marks</th>
            <th className="w-[16%]">Marks Obtained</th>
          </>
        ) : (
          <>
            <th className="w-[11%]">Total Marks</th>
            <th className="w-[12%]">Marks Obtained</th>
            <th className="w-[9%]">Grade</th>
            <th className="w-[10%]">Grade Point</th>
          </>
        )}
      </tr>
    </thead>
  );
}

function TranscriptSemesterRows({
  semester,
  fourYear,
  intermediate,
}: {
  semester: OfficialTranscriptView["semesters"][number];
  fourYear: boolean;
  intermediate: boolean;
}) {
  const columnCount = intermediate ? 5 : fourYear ? 7 : 8;
  const semesterName =
    SEMESTER_ORDINALS[semester.semesterNumber - 1] ??
    `SEMESTER ${semester.semesterNumber}`;
  const periodName = intermediate
    ? `PART ${["I", "II"][semester.semesterNumber - 1] ?? semester.semesterNumber}`
    : `${semesterName} SEMESTER`;

  return (
    <>
      <tr>
        <th
          colSpan={columnCount}
          className="border border-black py-0.5 text-center font-bold uppercase underline"
        >
          {periodName}
        </th>
      </tr>
      {semester.courses.map((course, index) => (
        <tr key={course.id} className="text-center">
          {!fourYear && (
            <td className="border border-black px-0.5">{index + 1}</td>
          )}
          <td className="border border-black px-0.5 text-left font-bold">
            {course.courseCode}
            {course.isRepeat ? "*" : ""}
          </td>
          <td dir="auto" className="border border-black px-0.5 text-left">
            {course.courseTitle}
          </td>
          {!intermediate && (
            <td className="border border-black px-0.5">
              {course.creditHours}
            </td>
          )}
          <td className="border border-black px-0.5">{course.totalMarks}</td>
          {fourYear && (
            <td className="border border-black px-0.5">
              {course.obtainedMarks ?? ""}
            </td>
          )}
          {!fourYear && (
            <td className="border border-black px-0.5 font-bold">
              {course.obtainedMarks ?? ""}
            </td>
          )}
          {!intermediate && (
            <>
              <td className="border border-black px-0.5 font-bold">
                {course.letterGrade ?? ""}
              </td>
              <td className="border border-black px-0.5 font-bold">
                {course.gradePoint === null ? "" : course.gradePoint.toFixed(1)}
              </td>
            </>
          )}
        </tr>
      ))}
      {semester.courses.length === 0 && (
        <tr>
          <td colSpan={columnCount} className="border border-black py-1">
            &nbsp;
          </td>
        </tr>
      )}
      {!intermediate && (
        <tr className="text-center">
          <td colSpan={columnCount - 2} />
          <th className="border border-black px-0.5">GPA</th>
          <td className="border border-black px-0.5 font-bold">
            {semester.gpa.toFixed(1)}
          </td>
        </tr>
      )}
    </>
  );
}

function TranscriptSummary({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
      <span>{label}</span>
      <strong className="min-w-[12mm] border-b border-black px-1 text-center">
        {value}
      </strong>
    </span>
  );
}
