// Types of careers within a career (specialties), Ontario schools, and ways to break in.
// Researched Dec 20, 2026. Specialty residency lengths follow the Royal College / CFPC figures
// (family medicine moves from 2 to 3 years, phased in from 2027). Investment banking groups follow
// how Canadian dealers organise their teams. Where a detail varies by employer or school, the text
// says so rather than guessing.
import type { School, Specialty, Step } from "./types";

type Paths = { specialties?: Specialty[]; schools?: School[]; breakIn?: Step[] };

const s = (id: string, name: string, what: string, path: string, group?: string): Specialty => ({ id, name, what, path, group });

const UNI = {
  western: { name: "Western University", where: "London", url: "https://www.uwo.ca" },
  toronto: { name: "University of Toronto", where: "Toronto", url: "https://www.utoronto.ca" },
  mcmaster: { name: "McMaster University", where: "Hamilton", url: "https://www.mcmaster.ca" },
  queens: { name: "Queen's University", where: "Kingston", url: "https://www.queensu.ca" },
  ottawa: { name: "University of Ottawa", where: "Ottawa", url: "https://www.uottawa.ca" },
  waterloo: { name: "University of Waterloo", where: "Waterloo", url: "https://uwaterloo.ca" },
  tmu: { name: "Toronto Metropolitan University", where: "Toronto", url: "https://www.torontomu.ca" },
  york: { name: "York University", where: "Toronto", url: "https://www.yorku.ca" },
  fanshawe: { name: "Fanshawe College", where: "London", url: "https://www.fanshawec.ca/programs-and-courses" },
};
const sc = (u: keyof typeof UNI, programs: string, url?: string): School => ({ ...UNI[u], programs, url: url ?? UNI[u].url });

export const PATHS: Record<string, Paths> = {
  physician: {
    specialties: [
      s("family", "Family physician", "Your community's go-to doctor for every age and problem, in clinics, hospitals or rural practice.", "Family medicine residency, currently 2 years (moving to 3 from 2027), then CCFP certification.", "Primary care"),
      s("emergency", "Emergency physician", "Fast-paced care for anyone who walks through the ER doors.", "5-year Royal College emergency medicine residency, or family medicine plus an added year in emergency medicine.", "Primary care"),
      s("internal", "General internal medicine", "Complex adult patients with many conditions at once, mostly in hospital.", "4-year internal medicine residency.", "Medicine"),
      s("cardiology", "Cardiologist", "Heart disease: heart attacks, rhythm problems, heart failure.", "Internal medicine core, then cardiology training: about 6–7 years total.", "Medicine"),
      s("oncology", "Medical oncologist", "Treats cancer with chemotherapy, immunotherapy and targeted drugs.", "Internal medicine core plus oncology: about 6 years.", "Medicine"),
      s("neurology", "Neurologist", "Brain and nerve disorders: stroke, epilepsy, MS.", "About 6 years of residency.", "Medicine"),
      s("pediatrics", "Pediatrician", "Medical care for babies, children and teens.", "4-year pediatrics residency, with subspecialties like neonatology or pediatric cardiology after.", "Medicine"),
      s("psychiatry", "Psychiatrist", "Diagnoses and treats mental illness, including with medication.", "5-year psychiatry residency; subspecialties include child and adolescent, geriatric and forensic.", "Medicine"),
      s("dermatology", "Dermatologist", "Skin, hair and nail conditions, including skin cancer.", "5-year dermatology residency.", "Medicine"),
      s("general-surgery", "General surgeon", "Operates on the abdomen, bowel, breast and more; handles trauma.", "5-year general surgery residency, then optional fellowships (colorectal, trauma, transplant).", "Surgery"),
      s("ortho", "Orthopedic surgeon", "Bones and joints: fractures, sports injuries, hip and knee replacements.", "5-year orthopedic surgery residency.", "Surgery"),
      s("neurosurgery", "Neurosurgeon", "Surgery on the brain and spine.", "6-year neurosurgery residency.", "Surgery"),
      s("plastics", "Plastic surgeon", "Reconstruction after injury, burns or cancer, plus cosmetic work.", "5-year plastic surgery residency.", "Surgery"),
      s("obgyn", "Obstetrician-gynecologist", "Pregnancy, birth and reproductive health.", "5-year residency.", "Surgery"),
      s("ophtho", "Ophthalmologist", "Eye disease and eye surgery, such as cataracts.", "5-year residency.", "Surgery"),
      s("anesthesia", "Anesthesiologist", "Keeps patients safe and pain-free during surgery; also critical care and pain medicine.", "5-year anesthesiology residency.", "Hospital-based"),
      s("radiology", "Radiologist", "Reads X-rays, CT and MRI scans and does image-guided procedures.", "5-year diagnostic radiology residency.", "Hospital-based"),
      s("pathology", "Pathologist", "Diagnoses disease from tissue and lab samples; forensic pathologists investigate deaths.", "5-year pathology residency.", "Hospital-based"),
      s("public-health", "Public health physician", "Protects whole populations: outbreaks, vaccines, health policy.", "5-year public health and preventive medicine residency.", "Population health"),
    ],
    schools: [
      sc("western", "MD at Schulich School of Medicine & Dentistry", "https://www.schulich.uwo.ca"),
      sc("toronto", "MD at Temerty Faculty of Medicine"),
      sc("mcmaster", "MD (3-year program) at Michael G. DeGroote School of Medicine"),
      sc("queens", "MD"),
      sc("ottawa", "MD (English and French streams)"),
      { name: "NOSM University", programs: "MD focused on Northern and rural care", where: "Sudbury and Thunder Bay", url: "https://www.nosm.ca" },
      sc("tmu", "MD at the new School of Medicine (Brampton, opened 2025)"),
    ],
    breakIn: [
      { title: "Hospital and community volunteering", detail: "Sustained, meaningful roles matter more than many short ones." },
      { title: "Research assistant roles", detail: "Ask professors at Western or your university about summer research positions." },
      { title: "Shadowing", detail: "Some physicians allow short shadowing; ask politely through your network." },
      { title: "Health-care jobs", detail: "PSW, paramedic, scribe or lab work gives real patient exposure and an income." },
    ],
  },
  "registered-nurse": {
    specialties: [
      s("emergency", "Emergency nurse", "Triage and treat patients in the ER.", "Gain hospital experience, then emergency courses; CNA emergency certification later."),
      s("critical-care", "Critical care (ICU) nurse", "Care for the sickest patients on ventilators and drips.", "Critical care courses after hiring; CNA certification later."),
      s("periop", "Operating room nurse", "Assist surgeons and keep patients safe during surgery.", "Perioperative nursing program after graduating."),
      s("peds", "Pediatric nurse", "Care for children and families.", "Children's hospital experience; pediatric certification later."),
      s("mental-health", "Mental health nurse", "Support people with mental illness and addictions.", "Mental health units and courses; CNA psychiatric certification later."),
      s("community", "Community and public health nurse", "Vaccines, school health, home care and outreach.", "Public health units and home care agencies hire RNs."),
      s("oncology", "Oncology nurse", "Care for people with cancer, including chemotherapy.", "Oncology courses and certification after experience."),
      s("np", "Nurse practitioner", "Diagnose, prescribe and run your own patient list.", "Master's-level NP program after RN experience, then NP registration with the CNO."),
    ],
    schools: [sc("western", "Western-Fanshawe Collaborative BScN", "https://www.uwo.ca/fhs/nursing/"), sc("fanshawe", "Practical Nursing and the collaborative BScN"), sc("mcmaster", "BScN"), sc("toronto", "BScN (for students with prior university)")],
    breakIn: [
      { title: "Clinical placements", detail: "Your final placement is often where you get hired; treat it like a long interview." },
      { title: "Student nurse summer jobs", detail: "Many hospitals hire nursing students as externs or summer staff." },
      { title: "New graduate programs", detail: "Ask hospitals about new-grad nursing initiatives and residencies." },
    ],
  },
  lawyer: {
    specialties: [
      s("corporate", "Corporate and commercial lawyer", "Mergers, financings, contracts and company governance.", "Large firms recruit students for summer and articling positions through formal recruits.", "Business law"),
      s("securities", "Securities and capital markets lawyer", "Help companies go public and raise money under securities law.", "Usually at large Bay Street firms.", "Business law"),
      s("tax", "Tax lawyer", "Structure deals and fight tax disputes.", "Often paired with accounting knowledge or a tax LLM.", "Business law"),
      s("ip", "Intellectual property lawyer", "Patents, trademarks and copyright for inventors and brands.", "Patent work often needs a science or engineering degree and patent agent exams.", "Business law"),
      s("litigation", "Civil litigator", "Take disputes to court and arbitration.", "Litigation boutiques and full-service firms; strong writing and advocacy.", "Courtroom"),
      s("criminal-defence", "Criminal defence lawyer", "Defend people charged with crimes.", "Small firms or solo practice; Legal Aid Ontario work is common.", "Courtroom"),
      s("crown", "Crown prosecutor", "Prosecute criminal cases for the province.", "Articling with the Ministry of the Attorney General is one route.", "Courtroom"),
      s("family", "Family lawyer", "Separation, divorce, custody and support.", "Small and mid-size firms; mediation training helps.", "People law"),
      s("employment", "Employment and labour lawyer", "Represent employees, employers or unions.", "Firms on either side, unions or in-house.", "People law"),
      s("immigration", "Immigration lawyer", "Help people come to and stay in Canada; refugee claims.", "Small firms, clinics and non-profits.", "People law"),
      s("estates", "Wills and estates lawyer", "Plan estates and resolve inheritance disputes.", "Often combined with real estate in smaller firms.", "People law"),
      s("real-estate", "Real estate lawyer", "Close home and commercial property deals.", "Small and mid-size firms across Ontario.", "People law"),
      s("in-house", "In-house counsel", "The lawyer inside a company, bank or tech firm.", "Usually after a few years at a firm.", "Other paths"),
      s("government", "Government and public interest lawyer", "Write laws, advise ministries, or work at legal clinics.", "Government articling programs and community legal clinics.", "Other paths"),
    ],
    schools: [
      sc("western", "JD at Western Law", "https://law.uwo.ca"),
      sc("toronto", "JD"),
      { name: "Osgoode Hall Law School (York)", programs: "JD", where: "Toronto", url: "https://www.osgoode.yorku.ca" },
      sc("queens", "JD"),
      sc("ottawa", "JD (common law)"),
      { name: "University of Windsor", programs: "JD and dual Canadian-American JD", where: "Windsor", url: "https://www.uwindsor.ca" },
      { name: "Lakehead University (Bora Laskin Faculty of Law)", programs: "JD", where: "Thunder Bay", url: "https://www.lakeheadu.ca" },
      sc("tmu", "JD at Lincoln Alexander School of Law"),
    ],
    breakIn: [
      { title: "Legal clinic volunteering", detail: "Law schools run student legal aid clinics; Community Legal Services at Western serves London." },
      { title: "Summer and articling recruits", detail: "Large firms hire 2L summer students and articling students through formal recruiting timelines; start preparing in first year." },
      { title: "Articling or the Law Practice Program", detail: "Articling placements typically run about 10 months; the Law Practice Program is the alternative." },
    ],
  },
  "investment-banker": {
    specialties: [
      s("ma", "Mergers & acquisitions (M&A)", "Advise companies buying, selling or merging, from valuation through closing.", "Joined as an analyst in an M&A product group or via coverage groups.", "Product groups"),
      s("ecm", "Equity capital markets (ECM)", "Help companies raise money by selling shares: IPOs and follow-on offerings.", "Analyst role in ECM; market-facing and fast.", "Product groups"),
      s("dcm", "Debt capital markets (DCM)", "Help companies and governments raise money with bonds.", "Analyst role in DCM; strong for people who like markets and rates.", "Product groups"),
      s("levfin", "Leveraged finance", "Arrange loans and high-yield debt, often for private equity buyouts.", "Analyst role; heavy credit and modelling work.", "Product groups"),
      s("restructuring", "Restructuring", "Advise companies in financial trouble on fixing their balance sheet.", "Analyst role at banks or specialist advisers; legal and accounting heavy.", "Product groups"),
      s("mining", "Metals & mining coverage", "Canada's biggest specialty: advising mining companies worldwide.", "Coverage group analyst; geology interest helps.", "Coverage (industry) groups"),
      s("energy", "Oil & gas and power coverage", "Energy producers, pipelines, utilities and infrastructure.", "Coverage group analyst; often Calgary or Toronto.", "Coverage (industry) groups"),
      s("fig", "Financial institutions (FIG)", "Banks, insurers and asset managers.", "Coverage group analyst.", "Coverage (industry) groups"),
      s("tech", "Technology, media & telecom (TMT)", "Software, telecom and media companies.", "Coverage group analyst.", "Coverage (industry) groups"),
      s("diversified", "Diversified industries / consumer", "Industrials, retail, consumer brands and more.", "Coverage group analyst.", "Coverage (industry) groups"),
      s("st", "Sales & trading", "Buy and sell securities for clients in real time.", "Separate capital markets internships; quick maths and market sense.", "Related careers"),
      s("research", "Equity research", "Analyse public companies and publish buy/sell views.", "Research associate roles; CFA common.", "Related careers"),
      s("pe", "Private equity", "Buy whole companies, improve them and sell later.", "Usually after 2–3 years in banking or transaction services.", "Related careers"),
      s("corpdev", "Corporate development", "Run acquisitions from inside a company.", "Often after banking or consulting.", "Related careers"),
    ],
    schools: [
      { name: "Ivey Business School (Western)", programs: "HBA in Business Administration", where: "London", url: "https://www.ivey.uwo.ca" },
      { name: "Rotman Commerce (U of T)", programs: "BCom", where: "Toronto", url: "https://www.rotman.utoronto.ca" },
      { name: "Smith School of Business (Queen's)", programs: "BCom", where: "Kingston", url: "https://smith.queensu.ca" },
      { name: "Schulich School of Business (York)", programs: "BBA", where: "Toronto", url: "https://schulich.yorku.ca" },
      { name: "Lazaridis School (Wilfrid Laurier)", programs: "BBA", where: "Waterloo", url: "https://www.wlu.ca" },
      sc("waterloo", "Accounting and Financial Management (co-op)"),
    ],
    breakIn: [
      { title: "Student investment and finance clubs", detail: "Where you learn modelling and meet upper-year students who already work on Bay Street." },
      { title: "Summer analyst internships", detail: "Canada's Big Six bank-owned dealers (RBC, TD, BMO, Scotiabank, CIBC, National Bank) are the largest student employers; recruiting opens far ahead, so check their student pages early." },
      { title: "Big Four transaction services co-op", detail: "Deal teams at KPMG, Deloitte, PwC and EY take co-op students and are a common bridge into banking." },
      { title: "Boutiques and small-cap dealers", detail: "Smaller firms are more realistic first stops for students without finance experience." },
      { title: "Coffee chats", detail: "Short, prepared conversations with analysts and associates. Bring two good questions about their group." },
    ],
  },
  engineer: {
    specialties: [
      s("civil", "Civil engineer", "Roads, bridges, water systems and buildings.", "Civil engineering degree; often municipal or consulting firms."),
      s("mechanical", "Mechanical engineer", "Machines, vehicles, HVAC and manufacturing.", "Mechanical degree; London's manufacturing and defence sector hires."),
      s("electrical", "Electrical engineer", "Power systems, electronics and controls.", "Electrical degree; utilities and manufacturers."),
      s("software", "Software / computer engineer", "Software systems and computer hardware.", "Software or computer engineering degree; heavy co-op hiring."),
      s("chemical", "Chemical engineer", "Process plants: food, pharma, energy, materials.", "Chemical engineering degree."),
      s("biomedical", "Biomedical engineer", "Medical devices and health technology.", "Biomedical engineering or a dual degree (Western offers combined programs)."),
      s("mechatronics", "Mechatronics / robotics engineer", "Automation and robotics.", "Mechatronics degree."),
      s("environmental", "Environmental engineer", "Clean water, waste and remediation.", "Environmental or civil engineering."),
      s("aerospace", "Aerospace engineer", "Aircraft and spacecraft systems.", "Mechanical or aerospace engineering."),
    ],
    schools: [sc("western", "Engineering (common first year, then choose)", "https://www.eng.uwo.ca"), sc("waterloo", "Engineering with co-op"), sc("toronto", "Engineering"), sc("mcmaster", "Engineering"), sc("queens", "Engineering")],
    breakIn: [
      { title: "Co-op and internships", detail: "Waterloo is all co-op; Western and others offer internship years. Experience counts toward your licence." },
      { title: "Design teams", detail: "Formula racing, robotics or Engineers Without Borders. Employers love these." },
      { title: "Engineer-in-training roles", detail: "Your first jobs build the supervised experience PEO assesses." },
    ],
  },
  "software-developer": {
    specialties: [
      s("frontend", "Front-end developer", "Build what users see in the browser.", "JavaScript, React, accessibility and design sense."),
      s("backend", "Back-end developer", "Servers, databases and APIs.", "Python, Java, Go or Node; SQL and cloud."),
      s("fullstack", "Full-stack developer", "Both ends; common at startups.", "Breadth over depth; ship complete projects."),
      s("mobile", "Mobile developer", "iOS and Android apps.", "Swift, Kotlin or cross-platform tools."),
      s("games", "Game developer", "Gameplay, engines and tools. London is home to Digital Extremes.", "C++ or C#, Unity or Unreal; game jams."),
      s("devops", "DevOps / cloud engineer", "Automate deployment and keep systems running.", "Linux, cloud certs (AWS, Azure), containers."),
      s("ml", "Machine learning / AI engineer", "Build and deploy AI models.", "Python, math, ML courses; often a degree or master's."),
      s("embedded", "Embedded developer", "Software inside devices, vehicles and robots.", "C/C++ and electronics; computer engineering helps."),
    ],
    schools: [sc("western", "Computer Science, Software Engineering"), sc("waterloo", "Computer Science and Software Engineering (co-op)"), sc("fanshawe", "Computer Programming and Analysis")],
    breakIn: [
      { title: "Co-op terms", detail: "The most reliable way in; even one term changes your résumé." },
      { title: "Hackathons and game jams", detail: "Build something in a weekend and meet employers." },
      { title: "Open source", detail: "Fix a small bug in a project you use; it's public proof of skill." },
      { title: "Local tech meetups", detail: "TechAlliance events connect you with London companies.", link: { label: "TechAlliance", url: "https://techalliance.ca" } },
    ],
  },
  "data-analyst": {
    specialties: [
      s("bi", "Business intelligence analyst", "Dashboards and reporting for leaders.", "SQL plus Power BI or Tableau."),
      s("product", "Product analyst", "How people use an app and what to build next.", "SQL, experimentation, product sense."),
      s("data-science", "Data scientist", "Statistics and machine learning to predict and explain.", "Python, statistics; often a master's."),
      s("data-eng", "Data engineer", "Build the pipelines that move and clean data.", "SQL, Python, cloud data tools."),
      s("finance", "Financial / FP&A analyst", "Budgets, forecasts and business cases.", "Excel modelling; CPA or CFA later."),
    ],
    breakIn: [
      { title: "Own the reports in your current job", detail: "Volunteer to automate a spreadsheet; it's real experience." },
      { title: "Public data projects", detail: "City of London and Statistics Canada open data make good portfolio pieces." },
    ],
  },
  "cybersecurity-analyst": {
    specialties: [
      s("soc", "SOC analyst", "Monitor alerts and respond in a security operations centre.", "Security+ and log analysis; the usual first role."),
      s("pentest", "Penetration tester", "Legally hack systems to find holes.", "Hands-on labs, CTFs and offensive certifications."),
      s("ir", "Incident responder", "Lead the response when a breach happens.", "SOC experience, forensics skills."),
      s("grc", "Governance, risk & compliance", "Policies, audits and risk assessments.", "Less technical; audit or business background works."),
      s("cloud-sec", "Cloud security engineer", "Secure AWS, Azure and Google Cloud setups.", "Cloud certs plus security."),
    ],
  },
  accountant: {
    specialties: [
      s("audit", "Audit and assurance", "Check that companies' financial statements are accurate.", "Public accounting firms; the classic CPA training ground."),
      s("tax", "Tax", "Personal and corporate tax planning and filings.", "Tax groups at firms; CPA In-Depth Tax course later."),
      s("advisory", "Transaction and valuation advisory", "Due diligence and valuations for deals.", "Deal teams at Big Four and mid-size firms."),
      s("forensic", "Forensic accounting", "Investigate fraud and disputes.", "Experience plus a forensic designation."),
      s("industry", "Industry / management accountant", "Budgets and reporting inside a company.", "Controller and FP&A roles."),
      s("public-sector", "Government accountant", "Public finances and auditing government programs.", "City, provincial and federal roles."),
    ],
    breakIn: [
      { title: "Co-op with an accounting firm", detail: "Big Four (Deloitte, PwC, EY, KPMG) and mid-size firms (MNP, BDO, Grant Thornton) hire co-op students." },
      { title: "Bookkeeping or tax-season jobs", detail: "Tax season clinics and small firms hire students every spring." },
    ],
  },
  teacher: {
    specialties: [
      s("primary", "Primary / junior (K–6)", "All subjects with one class.", "Primary-Junior qualification in your B.Ed."),
      s("intermediate", "Intermediate / senior (7–12)", "Teach your subjects to teens.", "Two teachable subjects matching your degree."),
      s("french", "French immersion / FSL", "High demand across Ontario.", "Strong French plus FSL qualification."),
      s("special-ed", "Special education", "Support students with disabilities and learning needs.", "Special Education Additional Qualifications."),
      s("tech-ed", "Technological education", "Shop, construction, hospitality and tech classes.", "Trade or industry experience plus a diploma can qualify."),
      s("college", "College professor", "Teach adults at colleges like Fanshawe.", "Industry experience plus a degree; no B.Ed. needed."),
    ],
    breakIn: [
      { title: "Tutoring and coaching", detail: "Shows teacher education programs you can work with kids." },
      { title: "Occasional teaching", detail: "Most new teachers start on a board's supply list." },
    ],
  },
  "police-officer": {
    specialties: [
      s("patrol", "Patrol / front line", "Respond to 911 calls; everyone starts here.", "Recruit training, then field coaching."),
      s("traffic", "Traffic services", "Collision investigation and road safety.", "After a few years on patrol."),
      s("criminal-inv", "Detective / criminal investigations", "Major crimes, fraud, sexual assault units.", "Investigative courses and experience."),
      s("forensic", "Forensic identification", "Collect and analyse evidence at scenes.", "Specialised training after patrol."),
      s("tactical", "Emergency response / tactical", "High-risk calls and rescues.", "Selection and intensive training."),
      s("cyber", "Cybercrime", "Digital evidence and online offences.", "Tech background helps."),
      s("k9", "Canine unit", "Tracking and detection with a police dog.", "Competitive selection after patrol."),
    ],
    breakIn: [{ title: "Auxiliary and volunteer programs", detail: "Volunteering and community work strengthen applications." }],
  },
  paramedic: {
    specialties: [
      s("pcp", "Primary Care Paramedic", "The entry level for most services.", "2-year college program plus the AEMCA exam."),
      s("acp", "Advanced Care Paramedic", "More medications and advanced procedures.", "Additional college program after PCP experience."),
      s("ccp", "Critical Care Paramedic", "Air ambulance and critical transfers (Ornge).", "Further training after ACP."),
      s("community", "Community paramedic", "Home visits that keep people out of hospital.", "Programs run by paramedic services."),
    ],
  },
  "digital-marketer": {
    specialties: [
      s("seo", "SEO and content", "Get found on Google with great content.", "Writing plus analytics."),
      s("paid", "Paid ads / performance", "Run ad budgets on Google and Meta for results.", "Google Ads certs and testing skills."),
      s("social", "Social media", "Grow and engage audiences.", "Portfolio of accounts you've grown."),
      s("email", "Email and lifecycle", "Keep customers coming back.", "HubSpot or Klaviyo experience."),
      s("brand", "Brand and strategy", "Positioning and campaigns.", "Experience plus a marketing degree helps."),
    ],
  },
  "hr-specialist": {
    specialties: [
      s("recruiting", "Recruiter / talent acquisition", "Find and hire people.", "Agency or in-house recruiting roles."),
      s("hrbp", "HR business partner", "Advise managers on people issues.", "Generalist experience, CHRP."),
      s("comp", "Compensation and benefits", "Pay and benefit design.", "Analytical background."),
      s("labour", "Labour relations", "Union negotiations and grievances.", "Unionised workplaces; law knowledge."),
      s("ld", "Learning and development", "Training programs.", "Teaching or instructional design skills."),
    ],
  },
  "financial-advisor": {
    specialties: [
      s("planner", "Financial planner", "Whole-life money plans.", "CFP or QAFP via FP Canada."),
      s("wealth", "Wealth / investment advisor", "Manage clients' investments.", "CIRO proficiency exams through an investment dealer."),
      s("insurance", "Insurance advisor", "Life, disability and critical illness coverage.", "LLQP licence."),
      s("mortgage", "Mortgage agent", "Help people finance homes.", "FSRA mortgage agent licensing."),
    ],
  },
  "real-estate-agent": {
    specialties: [
      s("residential", "Residential agent", "Homes and condos.", "RECO registration."),
      s("commercial", "Commercial real estate", "Offices, retail and industrial property.", "Often salaried brokerage roles plus licensing."),
      s("property-mgmt", "Property manager", "Run buildings for owners.", "Property management licensing (CMRAO) for condos."),
    ],
  },
  "project-manager": {
    specialties: [
      s("construction", "Construction project manager", "Schedules, trades and budgets on builds.", "Construction management diploma or trade background."),
      s("it", "IT / software project manager", "Deliver software and system rollouts.", "Agile and Scrum training."),
      s("scrum", "Scrum master / agile coach", "Help teams work in sprints.", "Scrum certifications."),
    ],
  },
  "social-worker": {
    specialties: [
      s("child-protection", "Child protection", "Keep children safe with families and courts.", "Children's aid societies hire BSW/MSW grads."),
      s("hospital", "Hospital social worker", "Support patients and families through illness.", "MSW preferred."),
      s("school", "School social worker", "Support students' wellbeing.", "MSW usually required by boards."),
      s("clinical", "Clinical therapist", "Counselling and psychotherapy.", "MSW plus supervised clinical hours."),
      s("community", "Community development", "Housing, food security and advocacy.", "Non-profits and municipalities."),
    ],
  },
  "graphic-designer": {
    specialties: [
      s("brand", "Brand identity", "Logos and visual systems.", "Portfolio of identities."),
      s("motion", "Motion designer", "Animated graphics for video and social.", "After Effects skills."),
      s("packaging", "Packaging designer", "Products on shelves.", "Print production knowledge."),
      s("ui", "UI designer", "Screens for apps and websites.", "Figma and UX fundamentals."),
    ],
  },
  "cook-chef": {
    specialties: [
      s("line", "Line cook to chef de cuisine", "Restaurant kitchen ladder.", "Red Seal helps."),
      s("pastry", "Pastry chef / baker", "Breads, desserts and pastry.", "Baking programs and apprenticeship."),
      s("private", "Private chef / catering", "Cook for clients and events.", "Experience plus food safety and a business."),
    ],
  },
  dentist: {
    specialties: [
      s("general", "General dentist", "Most dentists: checkups, fillings, crowns.", "DDS plus registration."),
      s("ortho", "Orthodontist", "Braces and aligners.", "Graduate specialty program after DDS."),
      s("oms", "Oral and maxillofacial surgeon", "Jaw surgery, extractions and implants.", "Long surgical specialty training."),
      s("pedo", "Pediatric dentist", "Children's dental care.", "Graduate specialty program."),
      s("endo", "Endodontist", "Root canals.", "Graduate specialty program."),
      s("perio", "Periodontist", "Gums and implants.", "Graduate specialty program."),
    ],
  },
  pharmacist: {
    specialties: [
      s("community", "Community pharmacist", "Retail pharmacies.", "PharmD plus registration."),
      s("hospital", "Hospital pharmacist", "Medication plans on hospital teams.", "Hospital residency is common."),
      s("industry", "Industry and regulatory", "Drug development and approvals.", "Experience plus regulatory courses."),
    ],
  },
  physiotherapist: {
    specialties: [
      s("ortho", "Orthopaedic / sports", "Injuries and post-surgery rehab.", "Manual therapy and sport courses."),
      s("neuro", "Neurological", "Stroke, brain and spinal injury rehab.", "Hospital and rehab centres."),
      s("cardioresp", "Cardiorespiratory", "Heart and lung rehab, ICU.", "Hospital roles."),
      s("pelvic", "Pelvic health", "Pregnancy, postpartum and continence.", "Post-graduate courses."),
      s("peds", "Pediatric", "Children's development and rehab.", "Children's treatment centres."),
    ],
  },
  "mental-health": {
    specialties: [
      s("clinical", "Clinical psychologist", "Assess and treat mental illness.", "Doctorate plus supervised practice."),
      s("school", "School psychologist", "Learning assessments and support.", "Graduate program in school psychology."),
      s("neuro", "Neuropsychologist", "Brain injury and cognitive assessments.", "Doctorate with neuropsychology training."),
      s("rp", "Registered psychotherapist", "Talk therapy for individuals, couples and families.", "Master's-level program plus CRPO registration."),
      s("io", "Industrial-organisational psychology", "Workplaces, hiring and leadership.", "Master's or doctorate; usually unregulated roles."),
    ],
  },
  "management-consultant": {
    specialties: [
      s("strategy", "Strategy consulting", "CEO-level questions: growth, M&A, new markets.", "Top grades plus case interview prep."),
      s("ops", "Operations consulting", "Make companies run faster and cheaper.", "Engineering backgrounds fit well."),
      s("tech", "Technology consulting", "Implement systems and digital transformations.", "Tech or business-tech degrees; large firms hire many."),
      s("people", "People and change", "Restructures, culture and HR systems.", "HR or psychology background."),
    ],
  },
  architect: {
    specialties: [
      s("residential", "Residential architect", "Homes and housing.", "Small and mid-size practices."),
      s("commercial", "Commercial and institutional", "Offices, schools and hospitals.", "Larger firms."),
      s("urban", "Urban designer / planner", "Neighbourhoods and streets.", "Planning degree or urban design focus."),
      s("heritage", "Heritage architect", "Restore historic buildings.", "Conservation courses."),
    ],
  },
  pilot: {
    specialties: [
      s("airline", "Airline pilot", "Fly passengers on scheduled routes.", "CPL plus ratings, regional experience, then ATPL."),
      s("cargo", "Cargo pilot", "Freight flights, often at night.", "Similar route to airline."),
      s("bush", "Bush / northern pilot", "Remote communities and float planes.", "A classic way to build hours."),
      s("instructor", "Flight instructor", "Teach new pilots.", "Instructor rating after CPL."),
      s("helicopter", "Helicopter pilot", "Medevac, firefighting and tours.", "Separate helicopter licence training."),
      s("military", "Military pilot", "Fly for the RCAF.", "Join the Canadian Armed Forces as an officer."),
    ],
  },
  "armed-forces": {
    specialties: [
      s("army", "Army", "Infantry, armour, artillery, engineers and support trades.", "Basic training then trade school."),
      s("navy", "Navy", "Ship crews, technicians and naval officers.", "Basic training then naval trades."),
      s("air", "Air Force", "Pilots, aerospace engineers and technicians.", "Officer or technician training."),
      s("health", "Health services", "Medical technicians, nurses and doctors.", "Paid education plans exist for some health roles."),
      s("reserve", "Primary Reserve (part-time)", "Train evenings and weekends near home.", "Reserve units recruit locally."),
    ],
  },
  electrician: {
    specialties: [
      s("construction", "Construction and maintenance", "New builds, renovations and commercial work.", "309A apprenticeship."),
      s("industrial", "Industrial electrician", "Factories, motors and controls.", "Industrial electrician apprenticeship."),
      s("solar-ev", "Solar, battery and EV systems", "Chargers, solar arrays and battery plants.", "Extra manufacturer and safety training after licensing."),
      s("controls", "Instrumentation and controls", "Automation and PLCs.", "Industrial experience plus controls courses."),
    ],
  },
};

/** Attach specialties, schools and ways in to each career id that has them. */
export function pathsFor(id: string): Paths {
  return PATHS[id] ?? {};
}
