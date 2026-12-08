# ToolKaro 1000 — the 451 new tools, by batch and cluster.
# Every name here is a genuinely buildable client-side tool (see PDF §5 for the engine each cluster runs on).

BATCHES = [
 {
  "no": 6, "name": "Student Essentials", "new_category": "Study & Learning",
  "why": "The tools a student opens every single day: planning study time, making flashcards, citing sources properly and turning notes into revision material. This batch is the reason a student bookmarks ToolKaro.",
  "clusters": [
   ("Study planning & time", [
     "Study Session Planner","Revision Timetable Generator","Exam Countdown Calculator","Syllabus Progress Tracker",
     "Spaced Repetition Scheduler","Study Hours Tracker","Daily Revision Checklist Maker","Subject Priority Ranker"]),
   ("Flashcards & memory", [
     "Flashcard Maker","Flashcard CSV Importer","Anki Deck Exporter","Mnemonic Sentence Generator",
     "Acronym Memory Maker","First-Letter Memory Cue Maker","Memory Palace Planner","Flashcard Print Sheet Maker"]),
   ("Notes & revision material", [
     "Cornell Notes Template Maker","Notes Outline Generator","Chapter Summary Worksheet","Key Terms Glossary Maker",
     "Question Bank Maker","Fill-in-the-Blanks Quiz Maker","True or False Quiz Maker","One-Page Revision Sheet Maker",
     "Concept Map Outline Maker","Notes Highlighter Planner"]),
   ("Citations & referencing", [
     "APA Citation Generator","MLA Citation Generator","Chicago Citation Generator","Harvard Citation Generator",
     "Vancouver Citation Generator","IEEE Citation Generator","BibTeX Entry Generator","Reference List Alphabetiser",
     "DOI Citation Builder","Website Citation Generator"]),
   ("Reading & comprehension", [
     "Reading Speed Tester","Reading Time Estimator","Text Difficulty Scorer","Vocabulary List Builder",
     "Unknown Words Highlighter","Paragraph Summariser Worksheet","SQ3R Reading Worksheet","Book Reading Progress Tracker"]),
   ("Assignment & presentation help", [
     "Essay Word Count Planner","Assignment Deadline Planner","Presentation Slide Timer","Speech Duration Calculator",
     "Group Project Task Splitter","Assignment Cover Page Maker","Table of Contents Maker","Bibliography Page Formatter"]),
   ("Group study & classroom", [
     "Group Study Session Planner","Peer Quiz Exchange Maker","Class Debate Teams Maker","Seminar Attendance Tracker",
     "Doubt List Organiser","Study Buddy Schedule Maker","Class Notes Sharing Index Maker","Teacher Feedback Form Maker"]),
  ],
 },
 {
  "no": 7, "name": "Maths Lab", "new_category": "Maths Lab",
  "why": "Homework and exam maths, solved step by step in the browser: equations, geometry, trigonometry, statistics and number theory. Every solver shows its working, not just the answer — that is what makes it a learning tool, not a cheating tool.",
  "clusters": [
   ("Algebra solvers", [
     "Quadratic Equation Solver","Linear Equation Solver","Two-Variable Simultaneous Equation Solver","Three-Variable Simultaneous Equation Solver",
     "Cubic Equation Solver","Inequality Solver","Log Rules and Natural Logarithm Worksheet","Exponent Calculator",
     "Surd Simplifier","Arithmetic Progression Calculator","Geometric Progression Calculator","Polynomial Remainder Calculator"]),
   ("Geometry — area, perimeter, volume", [
     "Triangle Area Calculator","Circle Area and Circumference Calculator","Trapezium Area Calculator","Parallelogram Area Calculator",
     "Sector and Segment Calculator","Cube Surface Area and Volume Calculator","Cuboid Surface Area and Volume Calculator","Cylinder Surface Area and Volume Calculator",
     "Cone Surface Area and Volume Calculator","Sphere Surface Area and Volume Calculator","Pyramid Volume Calculator","Prism Volume Calculator",
     "Polygon Interior Angle Calculator","Pythagoras Theorem Solver"]),
   ("Trigonometry & triangles", [
     "Sine Cosine Tangent Calculator","Inverse Trigonometric Calculator","Sine Rule Solver","Cosine Rule Solver",
     "Triangle Angle Finder","Radian Degree Converter (Maths)","Bearing Calculator","Angle of Elevation Calculator"]),
   ("Number theory & arithmetic", [
     "Prime Number Checker","Prime Factorisation Tool","HCF and LCM Calculator","Divisibility Checker",
     "Factorial and Permutation Calculator","Combination nCr Calculator","Remainder Theorem and Modular Arithmetic Tool","Digital Root Calculator",
     "Perfect Number Checker","Armstrong Number Checker","Palindrome Number Checker","Number to Roman (Maths Lab)"]),
   ("Fractions, ratios & percentages (Maths)", [
     "Fraction Simplifier","Fraction Addition Calculator","Fraction to Decimal Converter (Maths)","Mixed Number Converter",
     "Ratio Simplifier","Ratio Split Calculator","Proportion Solver","Percentage Change (Maths Lab)"]),
   ("Statistics & probability (Maths Lab)", [
     "Mean Median Mode Calculator","Range and Quartile Calculator","Probability Calculator","Dice Probability Calculator",
     "Coin Toss Probability Calculator","Normal Distribution Calculator","Z-Score Calculator","Correlation Coefficient Calculator"]),
   ("Matrices, vectors & graphs", [
     "Matrix Addition Calculator","Matrix Multiplication Calculator","Matrix Determinant Calculator","Matrix Inverse Calculator",
     "Vector Magnitude Calculator","Dot Product Calculator","Straight Line Equation Finder","Gradient and Midpoint Calculator"]),
  ],
 },
 {
  "no": 8, "name": "Science Lab", "new_category": "Science Lab",
  "why": "The formula subjects: physics mechanics and electricity, chemistry moles and pH, biology basics and earth science. Each tool names the formula it uses and the unit of every input, so students learn the method while they check their work.",
  "clusters": [
   ("Physics — mechanics", [
     "Speed Velocity Acceleration Calculator","Newton Second Law Calculator","Kinetic Energy Calculator","Potential Energy Calculator",
     "Momentum Calculator","Force and Friction Calculator","Projectile Motion Calculator","Pendulum Period Calculator",
     "Work and Power Calculator","Pressure Calculator"]),
   ("Physics — electricity, waves & light", [
     "Ohm Law Calculator","Electrical Power Calculator","Series Resistance Calculator","Parallel Resistance Calculator",
     "Wave Speed Calculator","Frequency and Wavelength Calculator","Lens Equation Calculator","Mirror Equation Calculator",
     "Refractive Index Calculator","Sound Intensity Level Calculator"]),
   ("Chemistry — moles, solutions & gases", [
     "Mole Calculator","Molar Mass Calculator","Concentration and Molarity Calculator","Dilution Calculator",
     "pH Calculator","Ideal Gas Law Calculator","Percentage Composition Calculator","Empirical Formula Calculator",
     "Atom and Electron Counter","Oxidation Number Calculator"]),
   ("Chemistry — periodic table & reactions", [
     "Periodic Table Explorer","Element Quick Facts Finder","Chemical Equation Balancer","Stoichiometry Calculator",
     "Limiting Reagent Finder","Percentage Yield Calculator","Half-Life Calculator","Bond Type Predictor"]),
   ("Biology & earth science", [
     "Punnett Square Generator","DNA Base Complement Finder","Codon Table Lookup","BMI for Children and Teens Calculator",
     "Heart Rate Zone Calculator (Science)","Population Growth Calculator","Carbon Footprint Estimator (Student)","Water Cycle Diagram Label Maker",
     "Rock Cycle Quiz Maker","Latitude Longitude Converter (Geography)","Photosynthesis Equation Explorer"]),
   ("Units & scientific notation (Science)", [
     "Scientific Notation Converter","Significant Figures Counter","SI Prefix Converter","Density Calculator (Science)",
     "Temperature Conversion (Science Lab)","Energy Unit Converter (Science)"]),
  ],
 },
 {
  "no": 9, "name": "Developer & Coding Expansion", "new_category": None,
  "why": "Computer-science students are ToolKaro's second natural audience. This batch deepens the existing Developer category from 100 to 155 tools with the converters, visualisers and reference tools a CS student needs for assignments and lab work.",
  "clusters": [
   ("Number systems & CS maths", [
     "Binary to Decimal Converter (CS)","Decimal to Binary Converter (CS)","Octal Converter","Hexadecimal to Decimal Converter (CS)",
     "Binary Addition Calculator","Binary Multiplication Calculator","Ones Complement Calculator","Twos Complement Calculator",
     "Floating Point IEEE 754 Explorer","Bitwise Operation Calculator","Bit Shift Calculator","Boolean Expression Evaluator"]),
   ("Data structures & algorithms", [
     "Sorting Algorithm Visualiser","Binary Search Visualiser","Stack Operation Simulator","Queue Operation Simulator",
     "Linked List Visualiser","Binary Tree Traversal Tool","Big-O Complexity Cheatsheet Maker","Recursion Trace Worksheet",
     "Pseudocode to Flowchart Outline","Truth Table Generator"]),
   ("Web & coding practice", [
     "HTML Colour Code Picker (CS Lab)","CSS Unit Converter (CS Lab)","JavaScript Key Code Finder","ASCII Table Explorer",
     "Keyboard Shortcut Reference Maker","Regular Expression Cheatsheet Maker","Git Command Generator","Linux Command Reference Maker",
     "SQL Query Practice Worksheet","Database Normal Form Checker"]),
   ("Encoding, crypto & networks (CS)", [
     "Caesar Cipher Encoder (CS Lab)","Vigenere Cipher Tool","Playfair Cipher Tool","Rail Fence Cipher Tool",
     "IPv4 to IPv6 Format Mapper","Subnet Practice Generator","Binary IP Calculator","MAC Address Formatter",
     "Port Number Reference Finder","HTTP Status Practice Quiz"]),
   ("Code utilities for assignments", [
     "Code Indentation Fixer","Variable Name Generator","Comment Header Generator","Code Line Counter",
     "Code Readability Scorer","Flowchart Symbol Reference","ER Diagram Entity List Maker","DFD Level Planner",
     "Test Case Table Maker","Lab Record Index Maker","Viva Question Practice Maker","Project Synopsis Outline Maker","Project Demo Script Outline Maker"]),
  ],
 },
 {
  "no": 10, "name": "Language, Text & Writing", "new_category": "Language & Writing",
  "why": "Essays, languages and communication skills. Grammar-adjacent helpers that work without any AI server (rule-based checks, dictionaries stored as data, and structured worksheets), plus the transliteration and script tools Indian students actually ask for.",
  "clusters": [
   ("Writing & grammar helpers", [
     "Sentence Counter and Analyser","Paragraph Length Analyser","Passive Voice Detector","Sentence Length Checker",
     "Repeated Word Finder","Transition Words Highlighter","Essay Structure Checker","Formal Letter Formatter",
     "Informal Letter Formatter","Notice Writing Template Maker","Report Writing Template Maker","Paragraph Reorder Worksheet"]),
   ("Vocabulary & word tools", [
     "Synonym Finder (Word Lists)","Antonym Finder (Word Lists)","Word Family Builder","Prefix and Suffix Explorer",
     "Homophone Checker List","Confusing Words Reference","Spelling Practice List Maker","Word of the Day Card Maker",
     "Vocabulary Quiz Maker","Root Words Explorer"]),
   ("Language learning", [
     "Verb Conjugation Table Maker","Tense Practice Worksheet","Articles Practice Worksheet","Prepositions Practice Worksheet",
     "Singular Plural Practice Maker","Gender Nouns Practice Maker","Direct Indirect Speech Worksheet","Active Passive Voice Worksheet",
     "Translation Practice Worksheet","Handwriting Practice Sheet Maker"]),
   ("Indian scripts & transliteration", [
     "English to Hindi Transliteration Tool","Hindi Typing Practice Sheet","Devanagari Character Chart Maker","Roman Hindi Converter",
     "Number Words in Hindi Maker","Sanskrit Shloka Formatter","Regional Language Alphabet Chart Maker","Bilingual Vocabulary Card Maker"]),
   ("Speech, debate & elocution", [
     "Debate Speech Timer","Speech Word Counter and Pacer","Anchoring Script Outline Maker","Elocution Passage Practice Maker",
     "Tongue Twister Practice Cards","Pronunciation Syllable Splitter","Story Writing Prompt Maker","Poem Rhyme Scheme Checker","Story Character Name Maker","Dialogue Writing Worksheet"]),
  ],
 },
 {
  "no": 11, "name": "Image, Media & Design Expansion", "new_category": None,
  "why": "Project work, posters and presentations: the creative tools students need for assignments, science-fair boards, school magazines and social posts for college fests — all running on the Canvas and Web Audio engines ToolKaro already ships.",
  "clusters": [
   ("Image tools for projects", [
     "Photo Collage Maker","Before After Image Slider Maker","Image Border and Frame Maker","Rounded Corner Image Maker",
     "Image Splitter for Posters","Passport Photo Sheet Maker","ID Card Photo Maker","Certificate Border Maker",
     "Watermark Text on Photo (Projects)","Image Colour Palette Extractor (Projects)"]),
   ("Poster, banner & card makers", [
     "Science Fair Poster Maker","Quote Poster Maker","Event Banner Maker","Birthday Card Maker",
     "Thank You Card Maker","Invitation Card Maker","Name Tag Maker","Classroom Label Maker",
     "Timetable Poster Maker","Motivational Quote Image Maker"]),
   ("Audio & video for presentations", [
     "Voiceover Timing Calculator","Background Music Fade Planner","Video Subtitle SRT Maker","Subtitle Timing Shifter",
     "Presentation Narration Timer","Audio Speed for Revision Lectures","Lecture Audio Bookmarker","Video Chapter List Maker"]),
   ("Charts & diagrams (visual)", [
     "Bar Chart Image Maker","Pie Chart Image Maker","Line Chart Image Maker","Flowchart Image Maker",
     "Venn Diagram Maker","Timeline Image Maker","Mind Map Image Maker","Org Chart Image Maker"]),
   ("Design helpers", [
     "Font Pairing Preview (Projects)","Colour Scheme from Photo","Gradient Poster Background Maker","Pattern Tile Maker",
     "Logo Sketch Canvas","Icon Recolour Tool","Presentation Theme Colour Maker","Print Size and DPI Calculator","Print Bleed and Margin Guide Maker"]),
  ],
 },
 {
  "no": 12, "name": "PDF, Data & File Expansion", "new_category": None,
  "why": "The paperwork of student life: turning notes into printable PDFs, cleaning data for projects and practical files, and wrangling the files lecturers hand out. Built on the PDF-lib, PDF.js and JSZip engines already vendored in ToolKaro.",
  "clusters": [
   ("PDF for notes & print", [
     "Notes to Printable PDF Maker","PDF Booklet for Notes","Handwritten Notes Page Arranger","PDF Margin Adder",
     "PDF Crop Margins Tool","Two Pages Per Sheet Maker","PDF Form Field Counter","Watermark Notes PDF Maker",
     "PDF Page Size Changer","Print Cost Estimator for Notes"]),
   ("Data for projects & practicals", [
     "Survey Data Cleaner","Marks Sheet Data Formatter","Graph Data Point Extractor (Manual)","Data Table to Chart Data Converter",
     "Random Sample Picker","Roll Number List Generator","Attendance Register Formatter","Lab Reading Table Maker",
     "Observation Table Generator","Result Data Percentile Maker"]),
   ("Files & formats for submissions", [
     "Assignment File Namer","Submission Checklist Maker","File Size Reducer Planner","Batch File Renamer (Student)",
     "Folder Structure Maker for Projects","ZIP Submission Pack Maker","File Format Guide Finder","Document Word Goal Tracker",
     "Practical File Index Maker","Viva File Contents Maker"]),
   ("Spreadsheet-style helpers (no server)", [
     "Marks Calculator from Table","Grade Point Average from Table","Table Row Sorter","Table Column Merger",
     "Table Transpose Tool","Simple Interest Table Generator"]),
  ],
 },
 {
  "no": 13, "name": "Everyday Utilities & Money", "new_category": None,
  "why": "Adulting maths for students living away from home: pocket money, part-time income, travel, cooking for one, and the conversions daily life throws at you. This batch widens ToolKaro beyond the classroom so students keep it after they graduate.",
  "clusters": [
   ("Money & budgeting for students", [
     "Pocket Money Budget Planner","Monthly Expense Splitter","Part-Time Income Tax Estimator (Student)","Scholarship Amount Planner",
     "Education Loan EMI Planner","Hostel Fee Split Calculator","Mess Bill Splitter","Book Cost Sharing Calculator",
     "Savings Goal Calculator (Student)","Daily Spending Tracker Sheet Maker"]),
   ("Travel & daily life", [
     "Bus Pass Cost Calculator","Fuel Cost Trip Splitter","Distance Fare Estimator","Travel Time Planner",
     "Packing Checklist Maker","Weather Clothing Guide Maker","Laundry Schedule Planner","Room Rent Split Calculator","Semester Break Countdown Maker","Exam Centre Route Time Planner"]),
   ("Food, health & fitness", [
     "Recipe Quantity Scaler","Calorie Needs for Students Calculator","Water Intake Calculator","Sleep Cycle Calculator",
     "Step Distance Calculator","Exam Week Meal Planner","Caffeine Intake Tracker","Study Break Stretch Timer"]),
   ("Time, dates & everyday conversions", [
     "Semester Week Finder","Age for Exam Eligibility Checker","Days Until Birthday Calculator","Time Zone Meeting Planner (Student)",
     "Shoe Size Converter","Clothing Size Converter","Paper Size Guide Finder","Typing Speed Tester",
     "Words Per Minute Reading and Typing","Countdown Poster Data Maker","Random Team Maker","Dice and Coin Fairness Tester"]),
  ],
 },
 {
  "no": 14, "name": "Exam, Career & Placement", "new_category": "Exam & Career Prep",
  "why": "The finish line: board and entrance exam readiness, results analysis, and the first steps into careers — internships, resumes for freshers, aptitude practice and interview preparation. Career is ToolKaro's smallest category today (3 tools); this batch makes it a real destination.",
  "clusters": [
   ("Exam readiness & results", [
     "Marks Percentage and Grade Calculator","CGPA to Percentage Converter","SGPA Calculator","Target Marks Planner",
     "Exam Hall Time Planner","Answer Sheet Word Budget Maker","Negative Marking Impact Calculator","Rank Predictor Worksheet",
     "Cut-off Comparison Worksheet","Result Analysis Sheet Maker"]),
   ("Aptitude practice (quant & reasoning)", [
     "Percentage Aptitude Practice Maker","Profit and Loss Practice Maker","Time and Work Practice Maker","Time Speed Distance Practice Maker",
     "Simple and Compound Interest Practice Maker","Number Series Practice Maker","Blood Relations Practice Maker","Direction Sense Practice Maker",
     "Coding Decoding Practice Maker","Calendar Aptitude Practice Maker"]),
   ("Fresher career tools", [
     "Fresher Resume Structure Maker","Internship Application Tracker","Skills Gap Worksheet","LinkedIn Headline Maker (Fresher)",
     "Cover Email for Internships Maker","Interview Answer Timer","Group Discussion Points Organiser","Aptitude Test Score Tracker",
     "Offer Comparison Worksheet","First Salary Budget Planner"]),
   ("Competitive exam planning", [
     "UPSC Study Hours Planner","SSC and Banking Exam Marks Planner","JEE and NEET Rank Goal Planner","GATE Score Goal Worksheet",
     "CAT Percentile Goal Planner","State PSC Exam Calendar Maker","Scholarship Exam Finder Worksheet","Olympiad Practice Score Tracker",
     "Defence Exam Eligibility Checker","Teaching Exam Eligibility Checker"]),
  ],
 },
]
