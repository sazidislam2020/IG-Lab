# Ignite Lab: Ideal Customer Profile (ICP)

Date: 5 December 2026. Based on web research done the same day, plus the agreed plan in `docs/SUBSCRIPTIONS_PLAN.md`.

Shareable copy (private until shared): https://claude.ai/artifact/BUt1EyWJii5dTHiPUqz4eY

How to read this:
- **Fact** = from a cited source (links in each section and the source list at the end).
- **Estimate** = our own reasoning or a rough number. Marked *(estimate)*.
- **Assumption** = something we believe but have not checked with real customers. Marked *(assumption)*.

Nothing here has been tested with real Ignite Lab buyers yet. The first go-to-market moves (section 7) are meant to check it.

---

## 1. Summary

Ignite Lab sells hands-on coding, data and robotics practice in the browser, paid monthly by bKash at ৳149–৳899 a month. That is **cheap next to what Bangladeshi families and learners already pay**: offline kids' robotics classes in Dhaka cost ৳1,500–৳3,200 a month, one Ostad bootcamp costs ৳5,280–৳8,800, and English-medium school fees run ৳15,000–৳70,000 a month.

Four groups are worth going after, in this order:

| # | Segment | Why them | Best plan | Priority |
|---|---|---|---|---|
| A | Parents of class 6–10 students in Dhaka and Chattogram (English-medium and better-off Bangla-medium) | They already pay for tutoring and robotics clubs; robotics and AI are entering the class 6–10 curriculum; olympiads give a clear goal | All Access (yearly) or Pro | 1 |
| B | Private schools (English-medium first) buying seat licences | One deal = 30–200 seats; ৳399/seat/month is small next to their fees; they need a ready robotics/ICT lab for new curriculum and olympiads | School licence | 1 (slower, bigger) |
| C | University students and young job seekers (19–27) wanting data or coding skills for jobs and freelancing | Large, mobile-first, pays by bKash themselves, already buys ৳1,500–৳8,800 skills courses | Data Lab single pass, Pro | 2 |
| D | Teachers, robotics clubs and coaching centres | They bring students in groups and need tools, not content | School licence (small seat count) / referral | 3 |

Main risks: most homes have no computer (about 9%), so a phone-friendly experience matters; trust in a new brand is low next to 10 Minute School and Ostad; manual bKash confirmation adds friction.

---

## 2. Market facts (Bangladesh, 2025–2026)

### Internet, devices, payments
- **Internet users:** 77.7 million, 44.5% of people, in January 2025 ([DataReportal 2025](https://datareportal.com/reports/digital-2025-bangladesh)); 53.4% by end of 2026 ([DataReportal 2027](https://datareportal.com/reports/digital-2027-bangladesh)). BBS puts individual internet use at 59.2% in April–June 2026 ([Daily Star on BBS](https://thedailystar.net/news/technology/news/mobile-phone-use-reaches-896-bangladesh-bbs-4278021)).
- **Phones yes, computers no:** 75.1% of households own a smartphone, but only about 9.1–9.2% own a computer; 11.8% of people used a computer in the quarter ([Financial Express](https://thefinancialexpress.com.bd/trade/ict-use-rises-as-smartphone-tv-ownership-expands), [TBS](https://www.tbsnews.net/infograph/numbers/nearly-one-10-homes-bangladesh-owns-computer-1255746), [Daily Star](https://images.thedailystar.net/node/3221966)).
  - Meaning for us *(estimate)*: our buyers are mostly the ~10% of homes with a laptop/desktop, which overlaps heavily with urban, higher-income families. Everyone else will try us on a phone first.
- **bKash:** over 80 million verified users ([Financial Express](https://thefinancialexpress.com.bd/views/simplifying-digital-transactions-through-bkashs-add-money-feature)). The bKash app has an Education Fee section and bKash runs cashback campaigns with edtech brands, for example up to ৳600 cashback on 10 Minute School courses (Oct 2025–Jun 2026) ([bKash campaign](https://www.bkash.com/en/campaign/payment-10minschool-oct25), [Financial Express](https://thefinancialexpress.com.bd/trade/cashback-discounts-on-bkash-payment-for-10-minute-school-shikho-area71-academy-and-learning-bangladesh-course-fees)).

### Who pays for education today
- Households spent on average **৳27,340 a year on a secondary student** and ৳13,882 on a primary student in 2022 (Education Watch 2023, via [Wikipedia: Education financing in Bangladesh](https://en.wikipedia.org/wiki/Education_financing_in_Bangladesh)).
- **Coaching and private tutors are the biggest single share** of education spending, about 29% (33% in cities) ([Dhaka Tribune on BBS survey](https://www.dhakatribune.com/bangladesh/bangladesh-others/136525/29%25-of-education-cost-goes-to-coaching-private)). Urban households are more likely to pay for tutoring ([Pallegedara & Mottaleb 2018](https://ideas.repec.org/a/eee/injoed/v59y2018icp43-50.html)).
- So: **for school students, parents pay**, and they already pay monthly for extra learning. University students and job seekers usually pay for themselves *(assumption, consistent with how skills platforms market)*.

### School curriculum and olympiads
- AI, robotics, machine learning and cybersecurity get **more weight in class 6–10 textbooks from the next academic year** ([Financial Express](https://thefinancialexpress.com.bd/education/ai-robotics-cybersecurity-to-get-greater-focus-in-class-6-10-textbooks)); a detailed AI section is planned for the secondary ICT textbook ([Prothom Alo](https://en.prothomalo.com/bangladesh/s80v8ysma3)). A new curriculum is due 2027 or 2028 (reports differ) ([Dhaka Tribune](https://www.dhakatribune.com/bangladesh/education/386691/nctb-to-launch-new-curriculum-in-2027-based-on)), and textbooks are reported to be behind schedule ([Observer](https://observerbd.com/news/581387)).
  - Meaning for us *(estimate)*: schools will need ready-made robotics/AI practice material and teachers will need help. Timing is uncertain, so sell on "be ready early", not on a fixed date.
- **Robotics olympiads are growing:** IRO Bangladesh Open 2025 drew ~700 students from ~40 districts ([Digibangla](https://digibanglatech.news/157408)); WRO Bangladesh ran 14 activation workshops reaching ~2,000 students and sent teams to Singapore ([Digibangla](https://digibanglatech.news/157788), [Jagonews](https://www.jagonews24.com/en/education/news/87386)); Bangladesh won 11 medals at IRO 2025 ([Daily Star](https://online-d11.thedailystar.net/tech-startup/news/bangladesh-wins-11-awards-international-robot-olympiad-2025-4066501)). A medallist advised learning coding before hardware ([Daily Star feature](https://www.thedailystar.net/node/3878301)).

### Jobs and freelancing
- Bangladesh is the **2nd-largest supplier of online freelance labour** (about 16% share, Oxford Internet Institute index) ([Daily Star](https://www.thedailystar.net/node/3543351)). Active freelancers are put at ~500,000 (ICT Division) up to ~1 million (industry body) ([Observer](https://observerbd.com/news/552089)). Graduate unemployment is described as persistently high ([Observer](https://observerbd.com/news/581474)).
- Critics say many courses rush people into freelancing without real skills ([Prothom Alo](https://en.prothomalo.com/science-technology/science/f4afnn1g8m)). That is an opening for "practise until you can actually do it" positioning.

### Private schools
- About **168 English-medium schools, 127 of them in Dhaka**; enrolment roughly doubled to ~30,000 in a decade (British Council via [TBS](https://www.tbsnews.net/node/1383736)). Monthly tuition **৳15,000–৳70,000+** (same source).

---

## 3. Competitors and price points

| Who | What | Price seen (BDT unless stated) | Source |
|---|---|---|---|
| 10 Minute School | Academic batches, skills, English; huge brand, live classes | HSC batch ৳4,500 offer (৳5,500 regular); IELTS ৳15,000 per level; bKash cashback up to ৳600 | [10mscourse](https://10mscourse.com/10-minute-school-hsc-2027-bangla-english-ict-new-course-bath-2-0-discount/), [10MS English brochure](https://cdn.10minuteschool.com/images/Brochure_10MS_English_Centre_1715256964842.pdf), [bKash](https://www.bkash.com/en/campaign/payment-10minschool-oct25) |
| Ostad | Live skill bootcamps (AI/ML, web, engineering) | ৳5,280 discounted / ৳8,800 list per bootcamp | [Ostad](https://ostad.app/course/forward-deployed-engineering-bootcamp), [kothayki](https://www.kothayki.com/listings/ostad) |
| Bohubrihi | Recorded skills courses | ৳1,500–৳5,000 per course | [blog comparison](https://humayunkabirnaim.com/best-digital-marketing-courses-in-bangladesh/) |
| Interactive Cares | Skills courses, masterclasses | ৳300 masterclass to ৳5,000 course (from ৳10,000) | [Interactive Cares](http://courses.interactivecares.com/courses/) |
| Offline kids' robotics/coding academies (Dhaka) | In-person classes, kits | Cybernetics Robo ৳1,500–৳3,200 / month; KidsICT ৳5,000 per 2–3 month course; Zero One ৳8,000 per 1.5 months; AI Bangladesh ৳10,000 per 5 months | [Cybernetics Robo](https://cyberneticsrobo.com/academy-coding-training-workshop/), [KidsICT](http://www.kidsict.com/course.php), [Zero One](https://training.zeronebd.com/course/details/54), [AI Bangladesh](https://aibangladesh.net/our-services/kids-starter/) |
| Robotics clubs / olympiad groups (Robonauts, BDOSN/WRO activations) | Competition prep, workshops | Not found | [Daily Star feature](https://www.thedailystar.net/node/3878301), [BDOSN](https://bdosn.org/blog/news-events/robotics-on-the-road-wro-2025-activations-in-chattogram-division) |
| Codecademy (global) | Coding practice | $19.99–$39.99 / month | [Codecademy](https://www.codecademy.com/resources/blog/?p=5209) |
| DataCamp (global) | Data skills practice | about $28 / month billed yearly | [DataCamp](https://www.datacamp.com/blog/datacamp-vs-codecademy) |
| Coursera Plus (global) | University-style courses | $59 / month or $399 / year | [edubracket](https://edubracket.com/articles/cheapest-unlimited-online-course-subscriptions-2026) |

Notes:
- Prices change often and many are "discounted" list prices; treat them as ranges, checked on 5 Dec 2026.
- **Gap we fill** *(estimate)*: local platforms mostly sell **one-off courses** (video + live class). Few sell an **ongoing practice subscription** with code runs, data labs and a robot simulator in Bangla-friendly wording. Global practice tools cost 3–5× our price in USD and are not paid by bKash.
- **Risk:** 10 Minute School or Ostad could add coding labs. Our defence is the robot lab, the data labs and school licences, which take time to copy.

---

## 4. ICP segments

### Segment A: Parents of class 6–10 students in Dhaka and Chattogram

**Demographics** *(estimate unless cited)*
- Parents aged 35–50, salaried professionals or business owners, household income roughly ৳80,000+ a month.
- Child in class 6–10, English-medium or a well-known Bangla-medium/English-version school.
- Home has a laptop or desktop (only ~9% of households nationally, [TBS](https://www.tbsnews.net/infograph/numbers/nearly-one-10-homes-bangladesh-owns-computer-1255746)); child also uses a smartphone.
- Already pays for a tutor or coaching (29–33% of education spend, [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/bangladesh-others/136525/29%25-of-education-cost-goes-to-coaching-private)).

**Goals**
- Child does well in the new ICT/AI/robotics content at school.
- Child builds a "future skill" and something to show (projects, certificates, olympiad results) for A-levels, college admission and later study abroad.
- Screen time that is useful, not only games.

**Pains**
- Offline robotics classes cost ৳1,500–৳3,200 a month, need travel in Dhaka traffic, and kits are expensive.
- Hard to judge if the child is actually learning.
- Few good teachers for coding and robotics near home.

**Buying triggers**
- Start of the school year (January) and new textbooks with AI/robotics chapters.
- Olympiad registration seasons (IRO, WRO activations around mid-year).
- School holidays (after annual exams, December–January; Eid breaks).
- A friend's child won something or showed a project.

**Who decides, who pays**
- Parent decides and pays (often the mother researches, either parent pays by bKash) *(assumption)*. The child influences strongly ("my friend uses it").

**Budget**
- Fact: secondary-school spend averages ৳27,340 a year per student nationally ([Education Watch 2023](https://en.wikipedia.org/wiki/Education_financing_in_Bangladesh)); target families spend far more.
- *(estimate)* ৳500–৳1,500 a month for one extra skill is normal for this group, since offline robotics alone is ৳1,500–৳3,200.

**Plan that fits:** **All Access yearly (৳8,990)** for robotics-minded families; **Pro (৳649/month)** for coding-first. Start them on the 7-day All Access trial.

**Channels**
- Facebook parent groups (school-specific and "Dhaka moms" style groups), Facebook/Instagram ads aimed at parents 30–50 in Dhaka and Chattogram.
- School partnerships (Segment B) and robotics club referrals.
- Free online workshops before olympiad seasons; demo days at schools.
- YouTube short demos of the robot arm in Bangla.

**Objections and answers**
| Objection | Answer |
|---|---|
| "A screen can't teach robotics." | The 3D robot arm teaches the programming logic first, which is what olympiad winners say to learn before hardware. Kits can come later. |
| "We already pay a tutor." | All Access costs less per month than one month of offline robotics (৳1,500–৳3,200), and the child can practise every day. |
| "Is it safe and serious?" | Graded tasks, progress the parent can see, certificates, live classes with real teachers. |
| "My child won't stick with it." | Try All Access free for 7 days; monthly plan, stop any time. |
| "Paying online feels risky." | Pay by bKash, the same way you pay school fees in the bKash app. |

**Messages that land** *(assumption, to test)*
- "Robotics and AI are coming to class 6–10 textbooks. Give your child a head start, at home."
- "About ৳30 a day for coding, data and a robot lab."
- "Practise like an olympiad team, without a kit."

---

### Segment B: Private schools buying seat licences

**Demographics**
- English-medium schools (~168 nationally, 127 in Dhaka, [TBS](https://www.tbsnews.net/node/1383736)), then English-version and better-off Bangla-medium private schools in Dhaka and Chattogram.
- 300–2,000 students; has a computer lab *(estimate)*.

**Goals**
- Be ready for AI/robotics content in the new curriculum ([Financial Express](https://thefinancialexpress.com.bd/education/ai-robotics-cybersecurity-to-get-greater-focus-in-class-6-10-textbooks)).
- Show parents modern STEM (a selling point when fees are ৳15,000–৳70,000/month).
- Field olympiad teams and win medals for marketing.

**Pains**
- No trained robotics teacher; buying physical kits for a whole class is expensive and kits break.
- New textbooks late or incomplete ([Observer](https://observerbd.com/news/581387)).
- Need something the ICT teacher can run without becoming an expert.

**Buying triggers**
- Budget planning before the academic year (October–December for January start; English-medium schools often plan for an August/September session) *(assumption)*.
- Curriculum announcements; olympiad invitations; a parent complaint that the school is "behind".

**Who decides, who pays**
- Decides: principal or academic coordinator, often after the ICT/science teacher recommends it. Owner/board signs larger deals.
- Pays: the school, by bank transfer, yearly; may pass the cost to parents as a "tech fee" *(assumption)*.

**Budget**
- Our price: ৳399 per student a month, billed ৳4,788 a year. For a school charging ৳15,000/month tuition that is under 3% of fees *(estimate)*.
- For Bangla-medium schools with low fees this is likely too high (see section 6).

**Plan that fits:** **School licence (All Access per seat)**, minimum 10 seats, yearly. Start with one class or the robotics club, then expand.

**Channels**
- Direct visits and calls to principals and ICT heads (Dhaka first: Gulshan, Banani, Dhanmondi, Uttara, Bashundhara; then Chattogram).
- Robotics olympiad organisers and activation workshops (WRO/IRO run school tours, [BDOSN](https://bdosn.org/blog/news-events/robotics-on-the-road-wro-2025-activations-in-chattogram-division)).
- Free teacher training session; a 30-day pilot for one class.

**Objections and answers**
| Objection | Answer |
|---|---|
| "Our teachers can't teach this." | Lessons, graded tasks and the teacher dashboard come ready; we train the teacher in one session. |
| "We have no budget this year." | Start with the robotics club (10–30 seats); or add a small tech fee to parents. |
| "Lab computers are old." | Everything runs in the browser; no installs. *(check on low-end lab PCs before promising)* |
| "How do we know it works?" | 30-day pilot with one class; we report progress per student. |

**Messages that land** *(assumption)*
- "A ready robotics and AI lab for class 6–10, with no kits and no installs."
- "Your olympiad team can practise every day, not just on club day."
- "Less than ৳400 per student a month."

---

### Segment C: University students and young job seekers wanting data or coding skills

**Demographics** *(estimate)*
- Age 19–27, final-year students and fresh graduates from private and public universities, mostly in Dhaka, Chattogram, Rajshahi, Sylhet, Khulna.
- Smartphone always, laptop often (needed for study). Pays by bKash personally.

**Goals**
- Get a first job (data analyst, junior developer, MIS/Excel roles) or start freelancing.
- Show a portfolio: SQL, Excel/Sheets, Python, Power BI projects.

**Pains**
- Graduate unemployment is high ([Observer](https://observerbd.com/news/581474)); degrees don't prove skills.
- Bootcamps cost ৳5,000–৳8,800 each ([Ostad](https://ostad.app/course/forward-deployed-engineering-bootcamp)) and end; then no place to keep practising.
- Freelancing courses promise too much ([Prothom Alo](https://en.prothomalo.com/science-technology/science/f4afnn1g8m)).
- Global tools (DataCamp ~$28/month) are priced for the US and need a card.

**Buying triggers**
- Final semester and after graduation results; job circular seasons; internship applications.
- Seeing a job ad that asks for SQL/Excel/Power BI.
- After finishing a bootcamp and needing practice.

**Who decides, who pays:** the student themselves (sometimes a parent pays) *(assumption)*.

**Budget** *(estimate)*: ৳200–৳700 a month; they already pay ৳1,500–৳5,000 one-off for skills courses.

**Plan that fits:** **Data Lab single pass (৳299)** as the entry, then **Pro (৳649)** when they want courses and live classes too. Yearly Data Lab (৳2,990) for serious job seekers.

**Channels**
- University clubs (computer, business, career clubs), career fairs, LinkedIn and Facebook groups for jobs and freelancing.
- Free SQL/Excel challenges with a leaderboard; the free Library reader as a lead magnet.
- Short Bangla reels/TikToks: "solve this SQL question in 60 seconds".

**Objections and answers**
| Objection | Answer |
|---|---|
| "YouTube is free." | YouTube shows; Ignite Lab makes you do it and checks your answer. |
| "I'll take an Ostad bootcamp." | Do both: bootcamps teach for 2–3 months; Ignite Lab is where you keep practising for ৳299. |
| "Does it get me a job?" | It gives you practice and projects to show; we won't promise a job. |

**Messages that land** *(assumption)*
- "SQL, Excel, Python and Power BI practice for ৳299 a month. No card, pay by bKash."
- "Don't just watch tutorials. Solve real data problems until you're job-ready."

---

### Segment D: Teachers, robotics clubs and coaching centres

**Demographics** *(estimate)*: ICT teachers, private tutors who teach ICT/computer, robotics club organisers, small coaching centres in Dhaka and district towns. Many robotics academies charge ৳1,500–৳3,200/month per student ([Cybernetics Robo](https://cyberneticsrobo.com/academy-coding-training-workshop/)).

**Goals:** better lessons with less prep; more students; olympiad results.

**Pains:** expensive kits; no grading tools; building materials from scratch.

**Buying triggers:** new batch starting; olympiad season; new curriculum chapters.

**Who decides, who pays:** the teacher or centre owner decides; pays from student fees.

**Budget** *(estimate)*: ৳2,000–৳10,000 a month for a small group.

**Plan that fits:** **School licence with a small seat count (10–25 seats)**, or a referral deal where the teacher brings students who buy their own plans (coupon with a commission or free seat) *(recommendation)*.

**Channels:** Facebook teacher groups, olympiad workshops, direct outreach to academies listed online.

**Objections and answers**
| Objection | Answer |
|---|---|
| "It will replace me." | It's your tool: you teach, Ignite Lab does grading and practice. |
| "My students can't pay ৳899." | Seat licence at ৳399, or single passes from ৳149. |

**Messages that land** *(assumption)*: "Run a robotics class without buying 20 kits." / "Grading done for you; you teach."

---

## 5. Anti-ICP: who not to target (for now)

- **Rural families without a computer or steady internet.** Over half the country was offline at the start of 2025 ([DataReportal](https://datareportal.com/reports/digital-2025-bangladesh)); a phone-only experience of the code and robot labs is not strong enough yet. Reach them later through schools.
- **Parents wanting exam marks only (SSC/HSC grade coaching).** 10 Minute School and coaching centres own this; Ignite Lab is skills, not exam prep.
- **Children under about 9** *(estimate)*. The labs assume reading and typing; Scratch-style tools serve them better.
- **People wanting a guaranteed job or quick freelancing income.** They churn and complain. We sell practice, not placements.
- **Learners who only want hardware kits.** We don't sell kits; partner with kit sellers instead.
- **Large government school tenders now.** Long cycles, low per-seat prices, tender paperwork; revisit after paid pilots prove results.
- **Advanced engineers.** Our content is beginner to intermediate.

---

## 6. How current prices fit each segment, and recommendations

| Segment | Fitting plan | Our price | What they pay elsewhere | Fit |
|---|---|---|---|---|
| A. Parents (class 6–10) | All Access ৳899/mo or ৳8,990/yr; Pro ৳649 | ৳649–৳899/mo | Offline robotics ৳1,500–৳3,200/mo; tutors on top | **Good.** Cheaper than offline; could even bear more |
| B. English-medium schools | School licence ৳399/seat/mo (৳4,788/yr) | ৳4,788 per student/yr | Tuition ৳15,000–৳70,000/mo | **Good.** Under 3% of tuition |
| B2. Bangla-medium private schools | School licence | ৳4,788 per student/yr | Household secondary spend ~৳27,340/yr total | **Too high.** That is ~18% of a family's yearly school spend *(estimate)* |
| C. Students / job seekers | Data Lab ৳299; Pro ৳649 | ৳299–৳649/mo | Bootcamp ৳5,280–৳8,800 one-off; Bohubrihi ৳1,500–৳5,000 | **Good** for Data Lab; Pro is a stretch monthly, fine yearly |
| D. Teachers / clubs | Small school licence | ৳399/seat/mo | Charge students ৳1,500–৳3,200/mo | **Good.** Leaves the teacher a margin |

Recommendations *(all are suggestions to test, not decided)*:
1. **Keep consumer prices as they are for launch.** They undercut every local alternative we found. Don't discount further; use the 7-day trial instead.
2. **Push yearly for parents.** "৳8,990 a year, about what 3 months of offline robotics costs" is a strong line (at ৳3,000/month). Ask for yearly at the end of the trial.
3. **Add a lower school tier for Bangla-medium schools**, e.g. a "Lab only" seat (Code Lab + Robot Lab) around ৳99–৳149 per student a month, minimum 50 seats *(estimate)*. The school licence code already supports a plan per licence.
4. **Offer a club pack:** 10–30 seats for one robotics/ICT club, so schools can start small without a whole-class budget.
5. **Student discount for Segment C:** a coupon (e.g. 20% off Data Lab or Pro yearly with a university email or ID) via the existing coupon system.
6. **Seasonal coupons** tied to triggers: new school year (January), olympiad registration, job-circular season. Use the coupon system, not permanent price cuts.
7. **Ask bKash about an education cashback campaign** later, as 10 Minute School and others have done ([Financial Express](https://thefinancialexpress.com.bd/trade/cashback-discounts-on-bkash-payment-for-10-minute-school-shikho-area71-academy-and-learning-bangladesh-course-fees)). Needs a merchant relationship first.
8. **Watch the manual bKash step.** If many trials end without payment, the manual confirmation may be the cause; consider a payment gateway then.

---

## 7. Go-to-market: first moves

1. **Talk to 15 buyers before spending on ads.** 5 parents (Segment A), 5 school principals/ICT heads (B), 5 university students (C). Check budgets, triggers and objections above. Update this file.
2. **Run 3 school pilots in Dhaka** (2 English-medium, 1 English-version): one class or robotics club, 30 days free, then the school licence. Bring a short progress report per student.
3. **Hold a free "olympiad practice" online workshop** using the robot lab, promoted in parent and school Facebook groups and through olympiad organisers. Collect sign-ups into the 7-day trial.
4. **Launch a "SQL and Excel job-ready challenge"** for university students: free Library reader + leaderboard, converting to the Data Lab pass.
5. **Make the phone experience good enough to sign up, pay and do light lessons** on a phone, because 75% of homes have a smartphone and only ~9% a computer.
6. **Set up 5–10 teacher/club partners** with a referral coupon (Segment D).
7. **Track per segment:** trial starts, trial-to-paid %, monthly vs yearly mix, school pilot-to-paid. Review after 60 days and adjust prices only with that data.

---

## Sources

- DataReportal: [Digital 2025 Bangladesh](https://datareportal.com/reports/digital-2025-bangladesh), [Digital 2027 Bangladesh](https://datareportal.com/reports/digital-2027-bangladesh)
- BBS ICT use: [Daily Star](https://thedailystar.net/news/technology/news/mobile-phone-use-reaches-896-bangladesh-bbs-4278021), [Financial Express](https://thefinancialexpress.com.bd/trade/ict-use-rises-as-smartphone-tv-ownership-expands), [TBS](https://www.tbsnews.net/infograph/numbers/nearly-one-10-homes-bangladesh-owns-computer-1255746), [Daily Star 8.7%](https://images.thedailystar.net/node/3221966)
- bKash: [Financial Express](https://thefinancialexpress.com.bd/views/simplifying-digital-transactions-through-bkashs-add-money-feature), [10MS campaign](https://www.bkash.com/en/campaign/payment-10minschool-oct25), [edtech cashback](https://thefinancialexpress.com.bd/trade/cashback-discounts-on-bkash-payment-for-10-minute-school-shikho-area71-academy-and-learning-bangladesh-course-fees)
- Education spending: [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/bangladesh-others/136525/29%25-of-education-cost-goes-to-coaching-private), [IDEAS/RePEc](https://ideas.repec.org/a/eee/injoed/v59y2018icp43-50.html), [Wikipedia](https://en.wikipedia.org/wiki/Education_financing_in_Bangladesh)
- Curriculum: [Financial Express](https://thefinancialexpress.com.bd/education/ai-robotics-cybersecurity-to-get-greater-focus-in-class-6-10-textbooks), [Prothom Alo](https://en.prothomalo.com/bangladesh/s80v8ysma3), [Dhaka Tribune](https://www.dhakatribune.com/bangladesh/education/386691/nctb-to-launch-new-curriculum-in-2027-based-on), [Observer](https://observerbd.com/news/581387)
- Olympiads: [Daily Star IRO](https://online-d11.thedailystar.net/tech-startup/news/bangladesh-wins-11-awards-international-robot-olympiad-2025-4066501), [Digibangla IRO Open](https://digibanglatech.news/157408), [Digibangla WRO](https://digibanglatech.news/157788), [Jagonews](https://www.jagonews24.com/en/education/news/87386), [BDOSN](https://bdosn.org/blog/news-events/robotics-on-the-road-wro-2025-activations-in-chattogram-division), [Daily Star feature](https://www.thedailystar.net/node/3878301)
- Freelancing and jobs: [Daily Star](https://www.thedailystar.net/node/3543351), [Observer](https://observerbd.com/news/552089), [Observer](https://observerbd.com/news/581474), [Prothom Alo](https://en.prothomalo.com/science-technology/science/f4afnn1g8m)
- Schools: [TBS English-medium](https://www.tbsnews.net/node/1383736)
- Competitors: [10mscourse](https://10mscourse.com/10-minute-school-hsc-2027-bangla-english-ict-new-course-bath-2-0-discount/), [10MS English Centre](https://cdn.10minuteschool.com/images/Brochure_10MS_English_Centre_1715256964842.pdf), [Ostad](https://ostad.app/course/forward-deployed-engineering-bootcamp), [kothayki](https://www.kothayki.com/listings/ostad), [Bohubrihi via blog](https://humayunkabirnaim.com/best-digital-marketing-courses-in-bangladesh/), [Interactive Cares](http://courses.interactivecares.com/courses/), [Cybernetics Robo](https://cyberneticsrobo.com/academy-coding-training-workshop/), [KidsICT](http://www.kidsict.com/course.php), [Zero One](https://training.zeronebd.com/course/details/54), [AI Bangladesh](https://aibangladesh.net/our-services/kids-starter/), [Codecademy](https://www.codecademy.com/resources/blog/?p=5209), [DataCamp](https://www.datacamp.com/blog/datacamp-vs-codecademy), [edubracket](https://edubracket.com/articles/cheapest-unlimited-online-course-subscriptions-2026)

Limits of this research: many price pages are old or show temporary discounts; some reports conflict (curriculum start 2027 vs 2028; freelancer counts); no student-level device data exists nationally. Prices were checked through search results on 5 December 2026, not by buying.
