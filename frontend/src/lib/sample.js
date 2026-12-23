// Made-up sections of real courses, used only for the home page demo. They run
// through the same reading, clash and filter code as the real tool.
const meet = (type, times, days, location) => ({ event_type: type, times, days, location })

const lecLab = (key, lec, lab) => [
  key,
  [meet('LEC', ...lec), ...(lab ? [meet('LAB', ...lab)] : [])],
]

export const SAMPLE_COURSES = [
  [
    lecLab('CIS*2500*01', ['8:30 AM - 9:50 AM', 'Tue Thu', 'ROZH 104'], ['11:30 AM - 1:20 PM', 'Fri', 'THRN 2418']),
    lecLab('CIS*2500*02', ['10:00 AM - 11:20 AM', 'Tue Thu', 'ROZH 104'], ['2:30 PM - 4:20 PM', 'Mon', 'THRN 2418']),
    lecLab('CIS*2500*03', ['4:00 PM - 5:20 PM', 'Mon Wed', 'MCKN 120'], ['8:30 AM - 10:20 AM', 'Fri', 'THRN 2420']),
  ],
  [
    lecLab('MATH*1200*01', ['9:30 AM - 10:20 AM', 'Mon Wed Fri', 'MACN 105']),
    lecLab('MATH*1200*02', ['11:30 AM - 12:50 PM', 'Mon Wed', 'MACN 105']),
    lecLab('MATH*1200*03', ['1:00 PM - 2:20 PM', 'Tue Thu', 'THRN 1200']),
  ],
  [
    lecLab('CHEM*1040*01', ['8:30 AM - 9:50 AM', 'Mon Wed', 'WMEM 103'], ['2:30 PM - 5:20 PM', 'Tue', 'SCIE 3101']),
    lecLab('CHEM*1040*02', ['1:00 PM - 2:20 PM', 'Mon Wed', 'WMEM 103'], ['2:30 PM - 5:20 PM', 'Thu', 'SCIE 3101']),
    lecLab('CHEM*1040*03', ['11:30 AM - 12:50 PM', 'Tue Thu', 'ROZH 101'], ['2:30 PM - 5:20 PM', 'Fri', 'SCIE 3103']),
  ],
  [
    lecLab('ECON*1050*01', ['7:00 PM - 8:20 PM', 'Mon Wed', 'ROZH 104']),
    lecLab('ECON*1050*02', ['11:30 AM - 12:50 PM', 'Tue Thu', 'ROZH 104']),
    lecLab('ECON*1050*03', ['8:30 AM - 9:50 AM', 'Tue Thu', 'WMEM 103']),
    lecLab('ECON*1050*04', ['10:00 AM - 11:20 AM', 'Mon Wed', 'WMEM 103']),
  ],
]

const due = (id, event_type, event_date, weightage) => ({ id, event_type, event_date, weightage })

export const SAMPLE_DEADLINES = {
  'CIS*2500*02': [
    due(1, 'Assignment 1', '2025-09-26', 10),
    due(2, 'Assignment 2', '2025-10-17', 10),
    due(3, 'Midterm', '2025-10-23', 20),
    due(4, 'Assignment 3', '2025-11-21', 15),
    due(5, 'Final exam', '2025-12-09', 45),
  ],
  'MATH*1200*02': [
    due(6, 'Quiz 1', '2025-09-24', 5),
    due(7, 'Test 1', '2025-10-08', 20),
    due(8, 'Test 2', '2025-11-05', 20),
    due(9, 'Quiz 2', '2025-11-19', 5),
    due(10, 'Final exam', '2025-12-04', 50),
  ],
  'CHEM*1040*02': [
    due(11, 'Lab 1', '2025-09-18', 5),
    due(12, 'Lab 2', '2025-10-02', 5),
    due(13, 'Midterm', '2025-10-24', 25),
    due(14, 'Lab 3', '2025-10-30', 5),
    due(15, 'Lab 4', '2025-11-13', 5),
    due(16, 'Final exam', '2025-12-11', 55),
  ],
  'ECON*1050*02': [
    due(17, 'Midterm 1', '2025-10-22', 25),
    due(18, 'Midterm 2', '2025-11-20', 25),
    due(19, 'Final exam', '2025-12-06', 50),
  ],
}
