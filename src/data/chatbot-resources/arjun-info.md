# Arjun Rajawat - Personal Information

## 🧑 Basic Information
- **Full Name / Name / Who are you?**: Arjun Rajawat (also known as Prince Rajawat)
- **Age**: 26-year-old developer
- **Title / Profession / Role / Work**: Apps Script Developer | Java Full Stack Developer | Software Engineer
- **Current Position**: Apps Script Developer at D-Table Analytics, Bhopal (July 2026 – Present)
- **Home / Hometown / Birthplace**: Bhind, Madhya Pradesh, India
- **Current City / Location / Where do you live?**: Bhopal, Madhya Pradesh, India
- **Email / Mail / Contact Email**: arjunrajawat28@gmail.com
- **LinkedIn / LinkedIn Profile**: [linkedin.com/in/arjunrajawat16](https://www.linkedin.com/in/arjunrajawat16)
- **GitHub / GitHub Profile**: [github.com/PRINCE200016](https://github.com/PRINCE200016)

---

## 🧾 Professional Summary
Arjun Rajawat is a 26-year-old Apps Script Developer and Java Full Stack Engineer based in Bhopal, MP. He specializes in enterprise workflow automation, high-performance distributed architectures (like HydraPay, a payment ledger measured at 444 req/s with zero double debits, and SYNO, a multi-tenant gym SaaS), Spring Boot, and Google Apps Script enterprise systems.

---

## 💼 Professional Experience & My Journey
1. **Apps Script Developer** – D-Table Analytics, Bhopal (*July 2026 – Present*) [Work Experience]
   - Developed and maintained enterprise applications: HRMS, Attendance Management, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management System (IMS), Sales FMS, ERP Dashboards, and Enterprise Task Consolidator.
   - Built scalable automated workflows, calculations, approval processes, and scheduled tasks using Google Apps Script & Google Sheets APIs.
   - Implemented Role-Based Access Control (RBAC), secure SSO, and session management.
   - Enhanced performance via batch data processing, caching, deferred loading, and spreadsheet operation tuning.
   - Designed and implemented data migration and historical data reconciliation.
2. **Full Stack Java Development Course** – Online Platform (*2025*) [Training]
   - Comprehensive course on full-stack Java development.
3. **Java Full Stack Development Training** – iTrainU Technologies, Indore (*Dec 2024*) [Training]
   - Intensive training program focused on practical project development with Java, Spring Boot, and databases.
   - **Achieved the Best Project Award among 80+ trainees!**
4. **B.Sc. Computer Science** – Jiwaji University, Gwalior (*2025*) [Education]
5. **12th Grade** – Sadhana Vidya Niketan, Bhind (*2019*) – 66%
6. **10th Grade** – Scholars Public School, Bhind (*2017*) – 7.0 CGPA

---

## 🚀 Projects
1. HydraPay — Idempotent Payment Ledger & Settlement Engine (featured)
   - Role: Backend Engineer, designed and built end to end
   - Tech: Java 21, Spring Boot 3.5, PostgreSQL 16, Redis 7, Apache Kafka 3.7, Docker, Testcontainers
   - Measured: 444 req/s at 97 ms P99 (p50 11 ms) on a 15 W laptop CPU with the whole stack in one 4 GB Docker VM; 0 errors, 0 double debits, 0 deadlocks; 50 automated tests.
   - How: idempotency key claimed in the same DB transaction as the money movement, SHA-256 payload fingerprint rejects tampered retries, PostgreSQL triggers enforce zero-sum entries and append-only history, accounts locked in a fixed order (no deadlocks), transactional outbox relayed to Kafka (keeps working when Kafka or Redis is down).
   - GitHub: https://github.com/PRINCE200016/HydraPay

2. SYNO — Multi-Tenant Gym Management SaaS with an AI Fitness Coach
   - Role: Full Stack Developer & Product Owner (product design, backend, web, Android app, AI, deployment)
   - Tech: Java 21, Spring Boot, PostgreSQL, Flyway, React + TypeScript, Vite, Capacitor (Android), Google Gemini, Firebase Cloud Messaging, GitHub Actions, Docker, Vercel, Render
   - Features: memberships, renewals, payments and receipts, QR and location-aware attendance, classes with waitlist, staff, expenses and profit across branches; member app with three-tap workout logging, muscle-balance insights, levels and streaks; AI coach "Pulsy" for chat and weekly/monthly reports; Hindi and English.
   - Numbers: 4 user roles, 2 languages, web + Android, 1,100+ automated tests (800+ backend, 370+ frontend) in CI.
   - Status: deployed on web and Android and being offered to gyms. It is a commercial product, so the source code is private. Do not share implementation internals.
   - Product site: https://pulseport-9wiq.vercel.app | App (login required): https://pulseport-rho.vercel.app/

3. TripMind AI — Budget-First AI Travel Planner
   - Tech: Java 17, Spring Boot 3.2, Google Gemini (model fallback chain), PostgreSQL on Supabase, vanilla JavaScript, Docker, Open-Meteo, Wikipedia, OpenStreetMap
   - Features: Gemini suggests famous places and hidden gems across India; every suggestion is verified on open map data; a rule-based planner costs each trip door to door and only recommends trips within budget, with one-click fixes when nothing fits.
   - Numbers: AI search about 11–20 s; typically 7–8 of 8 places verified; 49 automated tests.
   - GitHub: https://github.com/PRINCE200016/travelai | Live: https://tripmind-ai.vercel.app

4. Jarvis — Voice-Enabled AI Assistant
   - Tech: Spring Boot, React, OpenAI API, Supabase
   - Features: voice and text input, user sign-in, saved conversations, server-side API key via a Spring Boot gateway.
   - GitHub: https://github.com/PRINCE200016/chatbot-avis | Live: https://huggingface.co/spaces/Arjunrajawat/Jarvis

5. Garden View Resort — Website, Booking Engine & Admin Panel (real client: a resort in Khajuraho)
   - Tech: React 19, Vite, Spring Boot 3 (Java 17), Spring Data JPA, Spring Security with JWT and BCrypt, Gmail SMTP, Docker, Vercel
   - Features: rooms, a restaurant menu of 204 dishes, event venues and gallery; a 4-step booking flow; availability checked against the units of each room type for the chosen dates; pricing with weekend rates and Indian GST slabs (0/12/18%); email confirmation; JWT-secured admin panel to confirm or cancel bookings; click-to-call and WhatsApp; SEO with schema.org structured data.
   - GitHub: https://github.com/PRINCE200016/Garden-View | Live: https://garden-view-resort.vercel.app

6. SkyCast — Real-Time Weather Dashboard
   - Tech: JavaScript, OpenWeather API, HTML5, CSS3
   - GitHub: https://github.com/PRINCE200016/Weather-web | Live: https://weather-web-theta-mocha.vercel.app/

---


## 🛠️ Technical Skills
- **Google Apps Script & Enterprise Development**: Google Apps Script, Google Sheets API, Apps Script Web Apps, Triggers & Scheduled Tasks, HTML Service, ERP/MIS Dashboards, Workflow Automation, Approval Workflows, HRMS / O2D / FMS / IMS systems
- **Backend & Architecture**: Role-Based Access Control (RBAC), SSO & Session Management, REST APIs, Batch Processing, Caching, Data Migration & Reconciliation, Data Validation & Error Handling, Idempotency, ACID Transactions, Double-Entry Ledger Design, Transactional Outbox Pattern, Event-Driven Architecture
- **Java & Backend Stack**: Java 21, Spring Boot, Hibernate
- **Databases & Messaging**: PostgreSQL 16, Redis, Apache Kafka, HikariCP, Google Sheets as Database, MySQL
- **Performance & Testing**: Load & Concurrency Testing, Testcontainers, Query/Index Optimization, Connection Pooling, Client-side Pagination, End-to-End Testing & Debugging, Postman
- **Frontend & Reporting**: React.js, JavaScript, Responsive UI, Dynamic Dashboards, KPI Cards, Skeleton Loaders, PDF/Excel/CSV Report Generation
- **Professional**: Requirement Analysis, Client Communication, Production Support, Problem Solving, Data Structures, Git & GitHub

---

## 📄 Contact Details
- **Email**: arjunrajawat28@gmail.com
- **LinkedIn**: https://www.linkedin.com/in/arjunrajawat16
- **GitHub**: https://github.com/PRINCE200016
- **Location**: Bhopal, Madhya Pradesh, India
