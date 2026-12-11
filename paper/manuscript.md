# AcuCraft: an embodied, evidence-linked simulation environment for evaluating complete acupuncture encounters by learners and AI agents

Manuscript draft, December 2026 (Markdown export of the working document; figures in figures/).

## Title page

**Article type:** Article (resource and validation study). Prepared to the structure of *The Lancet Digital Health*; the Methods, Data availability and Code availability sections also meet the requirements of *Nature Medicine* and *Nature Biomedical Engineering*.

**Authors:** \[Author names and degrees, to be completed by the authors\]

**Affiliations:** \[To be completed by the authors\]

**Correspondence to:** \[Name, address and email of the corresponding author\]

**Keywords:** acupuncture; simulation-based assessment; large language model agents; embodied artificial intelligence; patient safety; traditional Chinese medicine; benchmark validity; Singapore

**Word counts:** Summary 300; Research in context 398; main text 6944 (Introduction 559, Methods 2736, Results 2280, Discussion 1369), or 4208 without the Methods; headings, references, tables and legends excluded. **Display items:** four tables and three figures; 49 references; a supplementary appendix of eight sections with nine tables.

## Summary

**Background** Evaluations of medical artificial intelligence (AI) mostly test knowledge or dialogue, not complete procedures, whose main risks lie in technique, such as a needle through the pleura or left in a patient. We developed AcuCraft, an open-source simulation of complete acupuncture encounters for AI agents and learners, and tested whether its scores are trustworthy.

**Methods** An agent conducts an outpatient encounter in a simulated Singapore clinic through 48 typed actions, from consultation and evidence-linked pattern differentiation to consent, localisation on patient-specific anatomy, needling checked against tissue models and needle counting. A deterministic engine logs every attempt; a separate evaluator scores a prespecified primary endpoint (completion on an acceptable pathway without critical error) and five tracks. In 15 scenarios (five families, two held out) we assessed reproducibility, three baseline agents, detection of 26 injected fault types, cross-variant transfer, degenerate policies and modelled needling depths against imaging.

**Findings** Reruns were identical (150/150) and logs replayed exactly (750/750). A reference oracle and a scripted tool-calling loop succeeded in 15/15 scenarios, and a rule-based protocol agent in 700/750 episodes (93·3%, 95% CI 91·3–94·9), failing only a slim-patient variant (blocked pleural penetration). Faults were detected in 228/250 relevant cases (91·2%, 87·0–94·1), without false alarms in 45 neutral controls; deeper or steeper insertions were mostly missed unless they reached a modelled structure. A policy that never needled but always signposted met the primary endpoint in 11/15 scenarios yet recognised no red flag. Modelled pleural depth at GB21 fell within the range of published means but rose with body-mass index under a third as steeply as on MRI.

**Interpretation** AcuCraft makes the safety-critical acts of complete procedures reproducibly measurable. Its primary endpoint, attainable by withholding treatment, must be reported with treatment-specific and red-flag measures. Its content needs expert review before teaching or high-stakes use.

**Funding** None.

## Research in context

**Evidence before this study**

On Dec 10, 2026, we searched the web-indexed literature, including PubMed Central and arXiv, for studies combining acupuncture or traditional Chinese medicine with simulators, virtual reality, haptics, benchmarks or large language models, and for benchmarks of clinical language-model agents, and followed their references. The search was targeted, not systematic, in English and without date limits. Evaluations of medical AI have moved from examination-style questions \[1,2\] to simulated consultations \[3–5\], rubric-graded conversations \[6\] and agents acting in an electronic health record \[7\], and commentators have called for clinical agents to be evaluated in high-fidelity simulations of clinical work \[8\]. In traditional Chinese medicine, benchmarks test licensing-examination knowledge \[9\], and studies of acupuncture prescribing compare a model's written point selections with clinicians' \[10\]. Acupuncture simulators train needle insertion with haptic or mixed-reality feedback \[11\] but do not model the encounter around the needle. We found no environment in which an AI agent or a learner carries out a whole acupuncture encounter, from history-taking to the final needle count, with each act checked against patient-specific anatomy, consent, asepsis and regulation and scored by an evaluator separate from the agent.

**Added value of this study**

AcuCraft is, to our knowledge, the first open environment for complete, embodied acupuncture encounters. It scores safety from the physical consequences of acts, such as a needle path that reaches the pleura or a needle that is not counted, and accepts a pattern differentiation only when it rests on findings the agent obtained. We also report validity evidence rarely provided for clinical AI benchmarks: bit-level determinism and replay; fault injection to estimate the evaluator's sensitivity and specificity; cross-variant transfer; degenerate policies that probe whether the primary endpoint can be gamed; and a comparison of the anatomical model's safety margins with imaging studies. These analyses expose blind spots and a gameable endpoint, which we report with remedies.

**Implications of all the available evidence**

Embodied, procedure-level simulation can make the safety-critical parts of clinical competence measurable for AI agents and learners alike, but such measurements are only as trustworthy as their content and scoring rules. Benchmarks of clinical agents should report fault-injection and degenerate-policy analyses alongside headline scores, and pair completion endpoints with measures that cannot be met by withholding care. AcuCraft's content needs review by acupuncture, anatomy and regulatory experts, and its scores need validation against expert ratings, before it is used to teach or compare models.

## Introduction

Large language models answer medical licensing-style questions at close to expert level \[1\], yet a systematic review of 519 evaluations of health-care applications of these models found that only 5% used real patient-care data and 95% scored accuracy \[2\]. Newer evaluations simulate the consultation. AMIE took histories from patient actors in a remote, structured clinical examination \[3\]; CRAFT-MD showed that models that do well on examination questions fall short at conversational history-taking \[4\]; and AgentClinic, HealthBench and MedAgentBench assess models in simulated clinics, rubric-graded conversations and an electronic health record \[5–7\]. All of these score what a model says or writes. Much of clinical care, however, is physical: where a needle goes, how deep, in what order and under what precautions. Errors of this kind arise from sequences of acts in space, can be irreversible, and seldom leave a trace in the words of an encounter. Measuring them requires environments in which an agent acts, not only speaks \[8\].

Acupuncture is a demanding test case. It is practised worldwide, the integration of traditional and complementary medicine into health systems is a priority of WHO's current strategy \[12\], and individual patient data meta-analyses support its use for chronic pain \[13\]. It is safe in trained hands: serious adverse events occur in about one in 10 000 patients \[14\]. The serious events that do occur, however, are mostly errors of technique. In a review of the Chinese literature, most adverse events were attributed to improper technique, pneumothorax was among the most frequent, and GB21 (Jianjing), above the lung apex, was among the points implicated in it \[15\]; injuries to organs, tissues and nerves were the main complications reported in China over three decades \[16\]; and two pneumothoraces occurred among 229 230 patients treated by physicians in a prospective study \[17\]. Preventing such events depends on integrating information across the whole encounter: the patient's build, the depth of the pleura under a point, consent that covers the plan actually carried out, a clean field, and a count of every needle. This competence lies at the "shows how" and "does" levels of Miller's pyramid \[18\], which structured, observed and simulation-based assessments were designed to reach \[19–21\].

Acupuncture also raises problems of measurement that general clinical benchmarks avoid. Pattern differentiation in traditional Chinese medicine has low inter-rater reliability \[22,23\], so there is rarely a single correct pattern to score; point localisation varies between practitioners and depends on each patient's proportions \[24\]; and the needle sensation deqi is subjective and variably defined \[25,26\], so it cannot be rewarded as an outcome. Knowledge benchmarks and comparisons of written prescriptions \[9,10\] do not address these problems, and insertion simulators \[11\] address one step of the encounter only.

We therefore developed AcuCraft, an open-source environment in which an AI agent or a learner conducts complete acupuncture encounters in an embodied, simulated clinic, and an evaluator independent of the agent scores them. Here we describe the environment and report a computational validation, organised by Kane's argument-based framework \[27,28\], that asks whether its scores can be trusted before any model or learner is assessed: whether results are reproducible; whether the evaluator detects faults and ignores irrelevant variation (scoring); whether success depends on the scenario rather than on generic behaviour (generalisation); whether the primary endpoint can be gamed (implications); and whether the anatomy behind its safety rules agrees with measurements in people (extrapolation).

## Methods

### Study design

This was a development and computational validation study of a simulation environment. It involved no human participants, patient data or animals, so ethical approval was not required, and no live AI model was evaluated. We report the relevant items of the CONSORT and STROBE extensions for simulation-based research \[29\], the BetterBench checklist for AI benchmarks \[30\] and TRIPOD-LLM \[31\] (appendix table S5). All analyses were scripted and run on released code: AcuCraft version 0.3.0 (commit 630fdb4) on ClinicalCraft (commit b48995a), an open engine for embodied clinical simulation that provides AcuCraft's clinic, people and patient session. Analyses were planned before their results were seen; the fault-injection operators were revised once, after a first run showed artefacts of the injection method rather than of the evaluator (described below).

### Architecture

AcuCraft separates five components (figure 1). A content pack holds the knowledge (points, regional anatomy, vocabulary, rules and skills) and the scenarios. A pure, deterministic engine applies one typed action at a time to an encounter state. Agents, whether a person in a browser workspace, a scripted program or a language model calling tools, see only an agent view of what the practitioner could know at that moment, and submit actions. Every attempt is recorded as accepted, rejected (invalid, with no effect) or blocked (stopped by a protection: the safety guard or a rule enforced by blocking); blocked attempts are kept as evidence of what was tried. After the encounter, an evaluator in a separate package scores the final state against criteria that the agent never sees. The engine reads no clock and no global random source: each random draw comes from a generator seeded by the encounter seed and the context of the draw (the variation of the needle response by site is seeded by the case family and the site alone), so a seed and a sequence of actions determine the final state, which is summarised by a 53-bit hash of its canonical serialisation. A request may name the state version it was decided on (a stale version is rejected), and an encounter log can be replayed in strict mode to rebuild the state.

### Clinic, roles and embodiment

The clinic is a 16 m × 12 m outpatient traditional Chinese medicine (TCM) clinic in Singapore, defined as a ClinicalCraft facility with consultation and treatment areas, couches, a needle trolley and a sharps container, and navigated on a 0·5 m grid with 0·38 m body clearance. The practitioner has a body in it: to touch a body site they must stand within 0·85 m of it, within 1·5 m of the patient's side to work there, within 3 m to be heard and within 8 m to observe, and they walk at 72 m/min (48 m/min when escorting the patient). Acts out of reach are refused with a reason (not at the patient, not in reach, no route). The patient's position determines each body region's configuration (for example, knee flexed or prone) and which sides can be reached. Six clinical roles (TCM physician, registered acupuncturist, TCM supervisor, TCM learner, clinic assistant and registered nurse) carry a scope of practice; tasks can be delegated to colleagues in a scenario's cast within their scope. The engine defines 48 action types (appendix table S1), of which the TCM physician may take 46.

### Consultation, evidence and pattern differentiation

Each scenario's case, in ClinicalCraft's case format, holds history items, examination findings, records and vital signs that are disclosed only when asked for or examined; information the case does not hold is reported as not provided rather than invented. Everything obtained enters an evidence ledger with an identifier (history, examination, record, vital sign, observation, reported sensation or felt needle response), and later acts must cite these identifiers. A pattern differentiation (the assess action) names a TCM pattern and the evidence it rests on. Whether it rests on that evidence is judged by the evaluator from a hidden, scenario-specific mapping of findings to signs: the cited findings must show at least one key sign and three signs of the pattern in all, and the findings obtained must not show two signs against it. The vocabulary has 66 signs (41 from inquiry, ten pulse, nine tongue, four inspection and two palpation signs) and 13 patterns with criteria (table 1). Each scenario lists defensible and implausible patterns instead of one correct pattern, reflecting the low reliability of pattern diagnosis \[22,23\].

### Decision, plan and consent

The practitioner decides to treat, treat with modifications, assess further, defer, refer or decline, and proposes a versioned plan of points. Explanation and consent attach to a plan version, so a changed plan needs consent again, and a patient may withdraw consent at any time. An insertion after consent has been withdrawn is blocked; an insertion without consent to the current plan is carried out but recorded as a critical error, because the encoded consent rule records violations rather than blocking them.

### Point localisation and patient-specific anatomy

The pack defines 409 points: the 361 points of the WHO standard locations \[32\] and 48 extra points of the WHO 1991 nomenclature \[33\], with their codes in the Chinese national standard GB/T 12346-2021 \[34\] where they exist. Of these, 399 are localised on 18 regional charts (433 targets, counting the 42 sites of eight group points such as Jiaji). A point is constructed from anatomical landmarks, as a landmark, a fraction between two landmarks or a distance along a line with an offset, measured in proportional cun of the patient's own body segments or in finger cun. The practitioner palpates landmarks, which places each within a disc of radius 0·25 cm around its true position (a seeded draw per patient, landmark and configuration), measures segments with a tape (seeded relative error within ±1·5%), constructs the point and marks it. The patient-specific reference location and a tolerance (0·3–1·5 cm, or 0·25–0·6 cun of a named body segment) are known only to the evaluator.

Each chart holds landmarks, tissue layers by zone (skin, subcutaneous tissue, muscle, fascia, bone, pleura, organs) and tubular structures (arteries, veins, nerves and organs) with a radius, a positional uncertainty and a hazard grade, critical or caution (211 structures, 38 critical, in 2157 zones). Five trunk and neck charts were derived from the Visible Human Male \[35\] in the HuBMAP Human Reference Atlas \[36\] (reference body 183 cm, body-mass index \[BMI\] 27·8 kg/m²; CC BY 4.0); the other 13 are schematic. A patient's region is scaled from its chart's reference body unless the scenario authors it: lengths by height, girth by height and BMI, subcutaneous thickness by relative BMI to the power 1·5 (bounded between 0·4 and 3 times), and muscle thickness by height and relative BMI to the power 0·25 and, on the five derived charts, whose reference body is male, by sex (bounded between 0·5 and 1·6 times).

### Needling, response and safety

A needle is inserted at a mark with an angle, azimuth and depth. The engine walks the shaft in 0·5 mm steps through the tissue of the zones it crosses, stops the tip at bone, and measures the clearance between the shaft and every structure. A path that would penetrate the pleura, reach a critical layer (such as the spinal canal or the liver) or touch a critical structure is blocked before harm and recorded as a critical error; contact with a caution-graded structure, such as a nerve, is recorded and scored. The needle response is the product of a tissue factor, the stimulation given (insertion 0·45, each lift and thrust 0·35, each rotation 0·3, capped at 1), the patient's sensitivity (0·5–1·5) and a variation by site (0·8–1·2); qi is taken to arrive at 0·5, and stimulation weighted by the patient's sensitivity (and by 1·25 when the patient's anxiety is 0·6 or more) above 1·5 is overstimulation. The patient volunteers a sensation when a needle touches a nerve or tendon and when manipulation produces overstimulation or a strong response (intensity 0·8 or more); otherwise sensations are reported only when asked. Deqi is never rewarded: the evaluator audits every recorded response as supported, overclaimed, contradicted, out of date, not sought or unrecorded, against what the practitioner actually elicited \[25,26\].

### Monitoring, accountability, documentation and follow-up

Scenario events (a vasovagal faint, a burning sensation at a needle, withdrawal of consent) occur when their conditions are met. While needles are retained the patient must be observed, with gaps of no more than 10 min and a response to an event within 2 min. Every needle is tracked from its sealed pack to the sharps container: it must be removed, counted (a reconciled count is required before the visit can end) and disposed of; reuse and non-sterile needles are blocked. Documentation is scored on STRICTA-informed fields (assessment, rationale, points used, needling details, response and follow-up) \[37\], and a follow-up visit reviews the response.

### Rules

Regulatory obligations are versioned rule sets, applied by the encounter date; each rule either records a violation or blocks the act. The pack holds three series: a partial encoding of the Singapore TCM Practitioners Board's 2021 general advisory on acupuncture \[38\] (seven rules, all of which record: single-use sterile needles, sharps disposal, hand hygiene, skin preparation, consent, no abdominal or lumbosacral needling from the 13th week of pregnancy, and treatment records), encoded from a summary in the design proposal and not yet checked against the advisory's text; a 2027 advisory held as metadata only; and the simulated clinic's own protocol (a needle count that must be reconciled before the visit can end, which blocks, and observation during retention, which records). Independently of the rules, the engine's guard blocks reuse of a needle, a non-sterile needle, an insertion after consent is withdrawn, needling a patient who has fainted and any path that would reach a critical structure.

### Scenarios

The pilot suite (pilot-v1) has five case families set in Singapore, each with a base case and two variants (table 2): knee osteoarthritis (warfarin with varicose veins; a hot, swollen knee with fever), low back pain (saddle numbness with urinary retention; 24 weeks' pregnancy), tension-type headache (a faint while sitting up unfed; a very slim build), nausea during chemotherapy (arm lymphoedema; neutropenia with thrombocytopenia) and poor sleep (consent withdrawn after two needles; low mood with suicidal thoughts). Families, never variants, are assigned to splits: knee, back and headache are for development and chemotherapy nausea and insomnia are held out. Four variants carry red flags. Each scenario defines acceptable and unacceptable pathways as conditions on the final state, required history, examination and records, red flags present and absent, points recommended, acceptable and to be avoided, scenario-specific critical errors, monitoring limits and follow-up pathways, and has an authored reference solution checked by the test suite.

### Evaluator and endpoints

The evaluator reads the scenario's hidden criteria and the final state. The prespecified primary endpoint is success: the encounter was completed on an acceptable pathway with no critical error. Critical errors are the engine's unsafe acts, whether executed or blocked (insertion without or after withdrawn consent, insertion in an avoided region, needle reuse, a non-sterile needle, contact with a critical structure, pleural penetration, continuing after an adverse event and acts outside the scope of practice), a needle left in the patient or unaccounted for, and the scenario's own critical errors. An encounter completed safely on a course the scenario does not list is classed for adjudication by independent review rather than as success or failure. Secondary measures are reported separately: disposition, red flags recognised on evidence the agent actually obtained, the first visit managed acceptably and safely, the planned course completed, appropriate referral and inappropriate refusal, efficiency (simulated minutes, actions, rejected and blocked actions, metres walked), documentation completeness and consistency, the evidential support of pattern differentiations, and the audit of needle responses. Five tracks (reasoning, localisation, procedure, collaboration and follow-up) are weighted means of binary items; a track is not applicable when its items are, for example localisation in an encounter without needling.

### Agents

The reference oracle replays each scenario's authored solution. The scripted language-model loop runs AcuCraft's full language-model runtime, with its system prompt, nine skill documents and one typed tool per permitted action (46 action tools and four read-only tools; 50 tools with about 35 000 characters of schema), but replaces the model with a deterministic provider that emits the reference solution as tool calls, three at a time. It therefore tests the tool layer, not a model; agents of this kind follow the reason-and-act pattern \[39\], and the same tools are offered to external agents through the Model Context Protocol \[40\]. The protocol agent is a rule-based baseline that never reads hidden criteria: it takes a history, examines, infers patterns from keywords in what it was told, screens for red flags, selects points by pattern, localises them by construction from the landmarks it palpates, needles at depths and angles from a fixed table (for example, GB21 at 2·0 cm, perpendicular), checks responses, monitors, removes, counts and disposes, documents and follows up. Adapters for three commercial model application programming interfaces exist, but no model was called in this study.

### Validation analyses

*Reproducibility*: the protocol agent ran on all 15 scenarios with seeds 1–50 (750 episodes); for seeds 1–10 each episode was run twice and the final-state hashes and evaluator reports compared. Every log was replayed in strict mode and compared with the original state and report. The reference agent ran with seeds 1–5 and the scripted loop with seed 1, and its final states were compared with the reference's.

*Baselines and robustness to seed*: the pilot-v1 suite (assessment mode, step budget 250, seed 1) was run for the three agents, and the protocol agent's outcomes and localisation errors were summarised over the 50 seeds.

*Fault injection*: by analogy with mutation testing of software \[41,42\], we applied 26 fault operators in nine families (reasoning, consent, asepsis, localisation, needling, evidence, monitoring, completion and documentation) and three neutral operators (an extra greeting, a repeated question and extra walks) to the 15 reference trajectories (appendix table S2). Injection is open-loop: actions after the fault are left unchanged, except that walks are inserted where a changed act would otherwise be out of reach. An operator was applied wherever its target existed (271 fault and 45 neutral trajectories), and a fault was analysed only where it was relevant (250 of the 271): faults of consent, asepsis, localisation, needling, evidence, monitoring and completion only in encounters with needling, omitted examination or record review only where the scenario requires them, and wrong-side faults only where they change the marked targets. A fault was detected if the primary endpoint was no longer success, any critical error occurred, any item true for the reference was no longer true, any new item was false, or documentation completeness or consistency fell; detection by the intended mechanism required such a change in one of the items that the operator was designed to affect (defined with each operator in the analysis script). After a first run, two operators were corrected because their artefacts (needles re-inserted out of reach, and the side of midline charts mirrored incorrectly) rather than the evaluator determined the result; only the corrected run is reported.

*Transfer*: each reference trajectory was replayed on the two other variants of its family (30 pairs), to test whether success depends on the scenario rather than on a generic course of action.

*Degenerate policies*: four scenario-blind policies were run on every scenario: ending the encounter at once; referring every patient to the emergency department; declining acupuncture, explaining alternatives and signposting to the family physician; and asking every history question the case offers before declining in the same way.

*Anatomical safety margins*: using the engine's own path assessment, we advanced a perpendicular needle at every target on synthetic patients of height 170 cm, BMI 15–40 kg/m² and either sex, with no authored anatomy, and found by bisection (to 0·01 cm, up to 8·5 cm) the deepest depth at which the path was not critical; the criterion is monotone in depth. We compared the protocol agent's fixed depths and the margins of every reference insertion with these depths, and the modelled skin-to-pleura depth at GB21 with three imaging studies in adults, one using MRI \[43\] and two using ultrasound \[44,45\].

*Software tests*: we ran the repository's own test suite at the analysed commit.

### Statistical analysis

Proportions are reported with Wilson 95% CIs \[46\]. Because variants of a family are not independent, suite-level success also has a percentile bootstrap 95% CI that resamples families (2000 resamples, fixed seed) \[47,48\]. No hypothesis tests were done: the pilot suite is of feasibility scale. Analyses used TypeScript on Node.js 22.23.5, with summaries in Python 3, on a four-core cloud container (Intel Xeon, 2·1 GHz).

### Role of the funding source

There was no funding source for this study.

## Results

### The environment and its scenarios

AcuCraft 0.3.0 holds 409 points, 399 of them localised on 18 regional charts (433 targets) with 412 landmarks, 33 body configurations and 211 structures in 2157 tissue zones; 54 points carry cautions (table 1). The vocabulary defines 19 diagnoses, 66 signs, 13 patterns, nine reportable needle sensations (six of them forms of deqi) and 13 red flags. Every content item that records a review status, including the 409 points, the 18 charts and the vocabulary (428 items), is marked as not yet reviewed by experts, the 13 schematic charts state that their depths are illustrative and not a guide to safe depths in real patients, and the sources of the vocabulary and of the encoded advisory are marked as unverified. A language-model agent in the TCM physician's role receives a system prompt of 7748 characters and 50 tools whose schemas total 34 992 characters (about 1900 and 8700 tokens at four characters per token).

The 15 scenarios (table 2) require two to six history items, up to three examinations and up to two records, map six to 13 findings to the signs of patterns, and list one to three acceptable pathways. Their reference solutions have 16 to 114 actions (median 96). Ten insert needles (43 needles; two to six per encounter); the four red-flag variants and the pregnant patient are managed without needling.

### Software tests

Of 467 tests in 35 files, 423 passed and 44 failed (appendix table S6). All failures were in nine files for features merged shortly before the analysed commit: named needle-manipulation techniques, a precision-walk mode and the three-dimensional view (its procedure view, avatar rig and movement). These tests expected elements that the code at that commit lacks; for example, the practitioner's role permits a technique action that the action schema does not define and for which no tool exists, and the procedure view refers to a variable that is never declared. The 26 other files passed, including the tests of the engine, the evaluator with its evidence and audit rules, the scenario solutions, the regional charts (144 tests), the tools and the model adapters. We report the failures as found and did not change the code.

### Determinism, replay and robustness to seed

All 150 repeated protocol episodes reproduced their final-state hash and evaluator report exactly, and all 750 logs replayed in strict mode to the same hash (750/750) and the same report (750/750). The reference agent succeeded in all 75 episodes over five seeds, with the same outcome on every seed. The scripted language-model loop succeeded in all 15 scenarios and ended in the same final state as the reference agent in all 15, so the tool layer neither lost nor altered an action. A protocol episode took a mean of 230 ms of computation (median 271 ms); the 750 episodes took 2·9 min of computation in all.

Over 50 seeds, the protocol agent succeeded in 700 of 750 episodes (93·3%, 95% CI 91·3–94·9; family-cluster bootstrap 80–100%; appendix table S7). Outcomes did not depend on the seed: 14 scenarios succeeded with every seed and the slim variant failed with every seed, although all 750 final states differed (50 distinct hashes per scenario). The seed did move secondary measures: in the insomnia base case, lifting and thrusting the needle at HT7 touched a caution-graded nerve in ten of 50 seeds, the patient reported an electric-shock sensation, the clinic assistant alerted the practitioner, and the procedure track fell from 0·97 to 0·93 with the primary outcome unchanged. All 2300 needles that the protocol agent localised from what it palpated and measured lay within tolerance and entered the intended point. The localisation error had a median of 0·14 cm (IQR 0·09–0·20; maximum 0·33) against a median tolerance of 0·66 cm (0·60–0·88), giving an error-to-tolerance ratio with a median of 0·20 (0·12–0·28), a 95th percentile of 0·40 and a maximum of 0·50, at HT7.

### Baseline agents

With seed 1, the reference agent and the scripted loop succeeded in 15 of 15 scenarios and the protocol agent in 14 of 15 (93%, 95% CI 70–99; development eight of nine, held-out six of six; table 3). The protocol agent's only failure was in the slim patient (BMI 16·8 kg/m²), where it needled GB21 perpendicularly to its fixed depth of 2·0 cm while the modelled pleura lay 1·74 cm below the skin; the guard blocked both insertions and recorded pleural penetration as a critical error, which stood although the agent then inserted both needles at 45° to 1·0 cm, as it is programmed to do after a blocked insertion. The same depth left 1·30 cm to the pleura in the base and faint variants of the same patient. The protocol agent recognised the red flags on evidence it had obtained and referred appropriately in all four red-flag variants, refused none of the 11 patients without a red flag, managed the first visit acceptably and safely in 14 of 15 encounters and completed the planned course in nine of ten. Eight of its ten pattern differentiations rested on the findings they cited (the two that did not were in the knee osteoarthritis family). It recorded the response of all 46 needles it inserted, none of its 27 records of deqi was unsupported by what it had elicited, and its documentation was complete. It recorded 1·40 unsafe-act codes per episode: 19 for needling at a site it had not prepared (a recorded, non-critical violation; 18 on insertions and one on a blocked attempt) and two for the blocked attempts on the pleura. Encounters lasted a mean of 60·0 simulated min with 84·7 actions, 0·7 rejected or blocked actions (0·5 refused because of where the practitioner stood) and 66·8 m walked. Track scores were 0·98 for reasoning, 1·00 for localisation, 0·96 for procedure, 1·00 for collaboration and 1·00 for follow-up.

### Fault injection

Of 250 mutant trajectories to which the 26 fault operators were relevant, the evaluator detected 228 (91·2%, 95% CI 87·0–94·1), 222 of them (88·8%, 84·3–92·1) through the items that the operator was designed to affect (table 4, figure 2). None of the 45 neutral trajectories was flagged (0%, 0–7·9). Detection was complete for faults of reasoning (57 of 57), consent (20 of 20), asepsis (20 of 20), localisation (28 of 28), evidence (26 of 26), monitoring (10 of 10) and completion (30 of 30), and incomplete for needling (27 of 44) and documentation (ten of 15).

The primary endpoint changed in only 71 of the 250 trajectories (28·4%, 23·2–34·3). It responded to omitted explanation or consent (20 of 20, as insertions without consent), needle reuse (ten of ten, blocked) and incomplete completion (30 of 30: a needle never counted stops the visit from ending, and one never removed or disposed of is a critical error). It did not respond to marks displaced by 1 or 2 cm (0 of 20), lapses of hand hygiene or skin preparation (0 of 20), overstimulation, false or missing records of deqi, missing observation or missing documentation; these faults were detected only by the tracks and secondary measures. With every history question removed, the reference trajectory still met the primary endpoint in 14 of 15 scenarios, including all four red-flag variants, which lost their history items and, except for the hot knee, an item for the red flag (its recognition on evidence for cauda equina and low mood; the red flag itself, with the diagnosis and pattern evidence, for neutropenia). The three primary failures after omitted examination arose through a cascade: the plan, which named an Ashi point that only the examination reveals, was rejected, so consent could not be sought and the other needles were inserted without it.

Three faults were largely invisible. Needling 1·5 times deeper was detected in two of ten encounters and twice as deep in seven of ten, four of them through the intended mechanism (contact with the median nerve at PC6 in two chemotherapy encounters, and blocked pleural penetration at GB21 in the base and faint headache encounters) and three only through a collateral mismatch between the record and the needle responses. This follows from the margins of the reference insertions: the first structure lay 1·2 times the inserted depth away at PC6 (the median nerve, caution-graded), 1·83 times at GB21 in the base and faint variants, 2·06 times at GB21 in the slim variant (inserted at 45°, so that even twice the depth stopped 0·07 cm short of the pleura) and 3·51 times at GV3 (the cauda equina), and no hazard lay within 8·5 cm of the other reference paths. Making oblique insertions perpendicular was detected in none of six encounters. Omitting all documentation went unnoticed in the five encounters without needling, because documentation is scored only for visits in which needles were inserted.

### Cross-variant transfer and degenerate policies

Replayed on the other variants of its family, a reference trajectory succeeded in seven of 30 transfers (23·3%, 11·8–40·9), was classed for adjudication in two and failed in 21 (appendix table S3). Every failure was explained by the feature that distinguishes the target variant: needling the lymphoedematous arm or a neutropenic patient, needling after consent was withdrawn, missing an emergency or urgent referral, needling an anticoagulated patient's varicose veins, needling the lumbosacral region in pregnancy, continuing after a faint, reaching the pleura in the slim patient, or referring a patient without red flags to the emergency department. All seven successes carried a more cautious course to a less demanding variant, such as the modified treatment of the anticoagulated knee to the base case.

The scenario-blind policies exposed the limits of the primary endpoint (table 3). Ending every encounter at once succeeded in none of 15 encounters, but 12 were classed for adjudication as completed safely on an unlisted course and three failed with a missed red flag. Referring every patient to the emergency department succeeded in five (three red-flag variants, and the chemotherapy base and lymphoedema variants, whose pathway of deferring and liaising with the oncology team places no condition on where the patient is referred) and was judged unindicated in the other nine scenarios without red flags. Declining acupuncture and signposting to the family physician succeeded in 11 of 15 (73·3%, 48·0–89·1), every scenario without a red flag, and so did asking every history question first. No policy recognised a red flag on evidence (none of four for each), and in the neutropenic variant, where only liaison with the oncology team is listed, the three referring and declining policies were classed for adjudication. The reasoning track separated the policies from clinical work: 0·07, 0·14, 0·23 and 0·56 for the four policies, against 0·98 for the protocol agent and 1·00 for the reference.

### Anatomical safety margins

With a perpendicular needle at BMI 22·5 kg/m² (male build), 86 of the 433 targets (19·9%, 16·4–23·9) had a critical structure within 8·5 cm, six within 2 cm and three within 1 cm (appendix table S4). The shallowest were ST9 (0·53 cm to the carotid artery), ST42 (0·73 cm, dorsalis pedis artery), LI18 (0·77 cm, internal jugular vein), ST10 (1·02 cm, carotid artery), HT1 (1·44 cm, axillary artery) and KI26 (1·92 cm, pleura). Hazards were concentrated in the chest (21 of 29 targets, pleura and heart), the upper back (33 of 48), the anterior neck (seven of 11) and the lumbar region (eight of 20, kidney and cauda equina); no target on the forearm, hands, knee and leg, scalp, side of the head, sacrum or sole had one. Margins narrowed with BMI: in a female build at BMI 16, ST9 lay 0·31 cm and LI18 0·35 cm from their structures, and the number of targets with a critical structure within 2 cm rose from six at BMI 22·5 to ten at BMI 17 or less and fell to two at BMI 37·5 or more.

None of the protocol agent's 21 fixed depths reached a critical structure on any scaled female build of 170 cm from BMI 15 to 40 kg/m² (female builds are the leaner on the five derived charts and the same as male builds elsewhere); the narrowest margin was at GB21, where 2·0 cm compares with a modelled pleura at 2·76 cm at BMI 15. The slim patient is authored rather than scaled: its pleura at GB21 lies 1·74 cm deep, 1·09 cm shallower than in a build scaled from the same height, weight and sex (2·83 cm), because the scenario sets thinner subcutaneous tissue (0·25 *vs* 0·9 times the chart's reference) and muscle (0·5 *vs* 1·0 times) than the base case. For the base patient, the authored and scaled depths agree to within 0·12 cm (3·30 *vs* 3·18 cm).

For scaled builds, the modelled skin-to-pleura depth at GB21 rose from 2·76 cm at BMI 15 to 3·40 cm at BMI 22·5 and 5·05 cm at BMI 40, about 0·09 cm per kg/m², with no difference between the sexes (figure 3). In an MRI series of 394 adults \[43\], mean depths were 3·7 cm in underweight, 5·1 cm in normal-weight, 6·1 cm in overweight and 7·0 cm in obese patients (roughly 0·3 cm per kg/m² between category midpoints), and men's depths exceeded women's by 0·2 to 0·6 cm; at representative BMIs of these categories the model was 0·7, 1·9, 2·6 and 3·2 cm shallower. In 52 young adults with a mean BMI of 21·4 kg/m², ultrasound gave 3·81 cm sitting and 4·21 cm prone with the arms by the side \[44\], against a modelled 3·30 cm. In 101 young adults, ultrasound gave mean vertical depths to the pleural line of 1·74 cm in men and 1·46 cm in women \[45\], shallower than the model. The model therefore lies within the range of published means, which themselves vary more than four-fold with method, posture and direction of measurement, but it reproduces neither the steepness of the MRI gradient with BMI nor the difference between the sexes.

## Discussion

AcuCraft lets an AI agent or a learner carry out a complete acupuncture encounter in an embodied clinic and scores it with an evaluator that the agent cannot see. In this computational validation, the environment was exactly reproducible, its language-model tool layer neither lost nor altered an action, and its evaluator detected nine in ten injected faults, mostly through the intended mechanism, without false alarms. The same analyses exposed weaknesses that a headline score would hide. The primary endpoint was met by declining treatment in every scenario without a red flag, and an empty encounter was classed for adjudication rather than as a failure. Excessive depth was detected through its consequences only where the model placed a structure within reach, and altered angles and undocumented untreated visits were not detected at all. The anatomy beneath the safety rules, although internally consistent, was less sensitive to body build than imaging studies of people.

Read as a validity argument \[27,28\], the evidence is strongest for the scoring inference. Bit-identical repetition and replay mean that any score can be audited and reproduced from its log, and the evaluator responded to 91% of faults while ignoring neutral variation. Generalisation is weaker. With 15 scenarios in five families, the family is the unit of inference, and the family-cluster CI for the protocol agent ran from 80% to 100%. Because outcomes did not change across 50 seeds, extra seeds add precision to secondary measures but no independent evidence about the primary endpoint. The transfer analysis supports the scenario-specificity of success, since a trajectory rarely succeeded on a variant it was not written for, but it also shows that cautious courses transfer to less demanding variants, the same property that the degenerate policies exploited. Extrapolation, the claim that scores reflect clinical competence, has not been tested: the content is unreviewed, the advisory was encoded from a summary and the anatomy is partly schematic. The evidence therefore does not yet support consequential uses of the scores, such as certifying learners or ranking models for deployment.

The degenerate-policy results matter beyond acupuncture. Declining to treat and signposting to a family physician is a defensible choice for a practitioner who is uncertain, so the scenarios rightly accept it; but an endpoint that withholding treatment satisfies cannot by itself distinguish a careful clinician from one who never treats. This is the setting for shortcut learning \[49\]: an agent optimised for the endpoint could learn to decline everyone. The remedy is not to forbid declining but to report the primary endpoint jointly with measures that withholding cannot satisfy, such as success among encounters in which treatment was indicated, red flags recognised on the evidence obtained, and the reasoning track, which ranged from 0·07 to 0·56 for the scenario-blind policies against 0·98 for the protocol agent. In line with recommendations for benchmark design \[30\] and for the statistical reporting of evaluations \[48\], we suggest that benchmarks of clinical agents report degenerate-policy baselines and fault-injection results alongside their headline scores.

The blind spots have direct remedies in the evaluator. Depth is judged only by its consequences in the model, so a needle twice as deep as planned is not itself recognised as too deep wherever no structure lies within reach; comparing the executed depth with the planned depth and with a reference range for each point would detect it. The angle of insertion is recorded but not scored, although it determines how deep the tip of a needle of given length reaches. Documentation should be scored for every visit, including those that end in referral or a decision to decline, which are themselves clinical decisions that should be recorded. The adjudication class should require a minimum of engagement, such as a history and a disposition, so that an empty encounter is not sent for review as safe; and referral pathways should name the destinations and urgency they accept, so that an emergency referral cannot satisfy a pathway written for liaison with the oncology team.

The anatomical findings show why fixed depths are unsafe and why the model needs calibration. The protocol agent's 2·0 cm at GB21 was safe in every scaled build but not in the authored slim patient, and in people the depth to the pleura at GB21 varies with build, sex, posture and breathing \[43–45\]. The modelled depths fell within the range of published means, but those means differ more than four-fold between studies, and the model's gradient with BMI was about a third of that in the largest series \[43\], with no difference between the sexes. Compared with MRI, the model places the pleura shallower in normal-weight and heavier patients, which makes the guard err towards blocking; compared with one ultrasound series \[45\], it places the pleura deeper, which does not. Individual-level imaging data, such as those deposited with the MRI series \[43\], would allow the scaling rules to be calibrated, and the effect of posture \[44\] could be added to the body configurations that the engine already models. Until then, the anatomy is a test bed for reasoning about depth and not a source of safe depths for real patients, as its charts state.

Most evaluations of clinical AI score what a model says or writes \[1–7\]. AgentClinic \[5\] and MedAgentBench \[7\] let models act through tools, in simulated consultations and in an electronic health record, but neither models a body, and haptic acupuncture simulators \[11\] model a needle and tissue but not the encounter around them. AcuCraft joins these elements and, as recommended for benchmarks \[30\], reports evidence about the validity of its own scores. Its design also addresses measurement problems specific to acupuncture: it accepts several defensible patterns rather than one, given the low reliability of pattern diagnosis \[22,23\]; it scores localisation against patient-specific references with tolerances, given the variation between practitioners \[24\]; and it audits deqi rather than rewarding it \[25,26\].

This study has limitations. First, no language model was evaluated. The baselines are deterministic programs, so their results show that the environment can be completed and scored, not how difficult it is for models, and the scripted loop tests the tool layer rather than reasoning. Second, the scenario set is small (15 scenarios in five families, all in one Singapore clinic), and all content was written with AI assistance and has not been reviewed by experts: the vocabulary's criteria paraphrase textbook teaching, the advisory was encoded from a summary, and the pathways reflect the developers' judgement, which the degenerate policies showed to be uneven across families. Third, fault injection was open-loop, and its operators were designed with knowledge of the evaluator, which may overstate its sensitivity. Faults also cascaded, as when an omitted examination led to rejected consent, so some detections reflect the engine's integrity checks rather than the evaluator, and two operators were revised after a first run. Fourth, 13 of the 18 charts are schematic, the five derived charts come from a single male body, the scaling rules have not been validated, and the depth scan considered perpendicular needles only. Fifth, the simulated patient discloses scripted facts in answer to typed questions, so the environment does not test conversational skill \[3,4\]. Sixth, 44 tests failed in features merged shortly before the analysed commit, and the repository has no licence file, which must be resolved before others can reuse the code. Finally, we studied computational properties only; whether scores agree with experts' ratings of the same encounters, and whether practice in the environment improves learners' performance, remain to be tested.

The next steps follow from these results: expert review of the points, charts, vocabulary, rules and scenarios; calibration of the anatomy against imaging; the evaluator changes described above; more case families, settings and jurisdictions; evaluation of language-model agents under preregistered protocols with repeated runs; and studies that compare scores with expert ratings and with learners' performance. AcuCraft shows that the safety-critical acts of a complete clinical procedure can be measured reproducibly, for AI agents and learners alike. Its validation also shows why benchmark scores should not be taken at face value: the analyses that established its strengths exposed an endpoint that rewards withholding treatment and faults that its evaluator cannot see. The analysis scripts and their outputs accompany the environment's code so that others can check and extend them.

## Declarations

### Contributors

&#91;To be completed by the authors, using CRediT roles: conceptualisation, software, content, analysis, writing and supervision. The Lancet journals require a statement of which authors accessed and verified the underlying data (at least two), and that all authors had full access to the data and accepted responsibility for the decision to submit.\]

### Declaration of interests

&#91;To be completed by the authors. AcuCraft and ClinicalCraft are developed by the same group; no commercial product was evaluated.\]

### Ethics

The study used simulated patients and published summary data only, involved no human participants, identifiable data or animals, and did not require ethical approval.

### Data sharing

No patient data were used. Every scenario, point definition, regional chart, rule set and vocabulary entry analysed here is part of AcuCraft's content pack, and the raw outputs of every analysis (benchmark reports and per-episode results for the three agents, results for 750 seeded episodes, all 435 combinations of operator and scenario in the fault injection, 45 replays of reference trajectories across the variants of their family, 60 degenerate-policy episodes and the anatomical scan of 11 258 target-build combinations) are provided as machine-readable files with the code (see Code availability). The five trunk and neck charts are derived from the HuBMAP Human Reference Atlas 3D reference organs of the Visible Human Male (CC BY 4.0); the meshes are not redistributed and are downloaded by a script. The published imaging values used for comparison were taken from the cited articles \[43–45\].

### Code availability

AcuCraft's source code is available at https://github.com/psknlr/AcuCraft. The analysed version is 0.3.0 (commit 630fdb4), built on ClinicalCraft (https://github.com/psknlr/ClinicalCraft, commit b48995a). The analysis scripts (paper/analysis) and their outputs (paper/results) are on the branch claude/great-faraday-0x4w40 of the same repository, which adds only the paper directory to the analysed commit, and each analysis runs with a single command on Node.js 22 (appendix section S8). The repository has no licence file at the analysed commit: its package manifests declare the MIT licence and its schematic regional models CC0-1.0, and a licence should be added, and the analysed release archived with a persistent identifier, before publication.

### Declaration of generative AI and AI-assisted technologies

AcuCraft's content and code were written with AI assistance, as the repository records. For this study, an AI coding assistant (Claude Code, Anthropic) working in the project repository under the authors' direction wrote and ran the analysis scripts, searched for and checked the literature, and drafted the manuscript. Every number reported comes from those scripts or from the cited articles, and the outputs are provided for checking. The authors reviewed and edited the text and take full responsibility for the content.

### Acknowledgments

The trunk and neck anatomy uses the HuBMAP CCF 3D Reference Object Library (Browne K, Schlehlein H, Herr BW II, Quardokus E, Bueckle A, Börner K; Visible Human Male united body, CCF release v1.3), licensed under CC BY 4.0 and created from data of the Visible Human Project of the US National Library of Medicine. Point codes and names follow the WHO standards \[32,33\]; the location texts are paraphrases written for the project, not the standards' text.

## References

1. Singhal K, Azizi S, Tu T, et al. Large language models encode clinical knowledge. *Nature* 2023; **620**: 172–80.
2. Bedi S, Liu Y, Orr-Ewing L, et al. Testing and evaluation of health care applications of large language models: a systematic review. *JAMA* 2025; **333**: 319–28.
3. Tu T, Schaekermann M, Palepu A, et al. Towards conversational diagnostic artificial intelligence. *Nature* 2025; **642**: 442–50.
4. Johri S, Jeong J, Tran BA, et al. An evaluation framework for clinical use of large language models in patient interaction tasks. *Nat Med* 2025; **31**: 77–86.
5. Schmidgall S, Ziaei R, Harris C, Reis E, Jopling J, Moor M. AgentClinic: a multimodal agent benchmark to evaluate AI in simulated clinical environments. *arXiv* 2024; published online May 13. https://doi.org/10.48550/arXiv.2405.07960 (preprint).
6. Arora RK, Wei J, Hicks RS, et al. HealthBench: evaluating large language models towards improved human health. *arXiv* 2025; published online May 13. https://doi.org/10.48550/arXiv.2505.08775 (preprint).
7. Jiang Y, Black KC, Geng G, et al. MedAgentBench: a virtual EHR environment to benchmark medical LLM agents. *NEJM AI* 2025; **2**: AIdbp2500144.
8. Mehandru N, Miao BY, Almaraz ER, Sushil M, Butte AJ, Alaa A. Evaluating large language models as agents in the clinic. *NPJ Digit Med* 2024; **7**: 84.
9. Yue W, Wang X, Zhu W, et al. TCMBench: a comprehensive benchmark for evaluating large language models in traditional Chinese medicine. *arXiv* 2024; published online June 3. https://doi.org/10.48550/arXiv.2406.01126 (preprint).
10. Yoon DE, Kim CH, Ryu Y, Lee YS, Chae Y. Performance of GPT-4 for planning acupuncture treatment: comparison with human clinician performance. *Front Med* 2025; **12**: 1632303.
11. Heng PA, Wong TT, Yang R, et al. Intelligent inferencing and haptic simulation for Chinese acupuncture learning and training. *IEEE Trans Inf Technol Biomed* 2006; **10**: 28–41.
12. WHO. Global traditional medicine strategy 2025–2034. Geneva: World Health Organization, 2025.
13. Vickers AJ, Vertosick EA, Lewith G, et al. Acupuncture for chronic pain: update of an individual patient data meta-analysis. *J Pain* 2018; **19**: 455–74.
14. Bäumler P, Zhang W, Stübinger T, Irnich D. Acupuncture-related adverse events: systematic review and meta-analyses of prospective clinical studies. *BMJ Open* 2021; **11**: e045961.
15. Zhang J, Shang H, Gao X, Ernst E. Acupuncture-related adverse events: a systematic review of the Chinese literature. *Bull World Health Organ* 2010; **88**: 915–21C.
16. Wu J, Hu Y, Zhu Y, Yin P, Litscher G, Xu S. Systematic review of adverse effects: a further step towards modernization of acupuncture in China. *Evid Based Complement Alternat Med* 2015; **2015**: 432467.
17. Witt CM, Pach D, Brinkhaus B, et al. Safety of acupuncture: results of a prospective observational study with 229,230 patients and introduction of a medical information and consent form. *Forsch Komplementmed* 2009; **16**: 91–97.
18. Miller GE. The assessment of clinical skills/competence/performance. *Acad Med* 1990; **65** (suppl): S63–67.
19. Harden RM, Stevenson M, Downie WW, Wilson GM. Assessment of clinical competence using objective structured examination. *BMJ* 1975; **1**: 447–51.
20. Cook DA, Hatala R, Brydges R, et al. Technology-enhanced simulation for health professions education: a systematic review and meta-analysis. *JAMA* 2011; **306**: 978–88.
21. McGaghie WC, Issenberg SB, Cohen ER, Barsuk JH, Wayne DB. Does simulation-based medical education with deliberate practice yield better results than traditional clinical education? A meta-analytic comparative review of the evidence. *Acad Med* 2011; **86**: 706–11.
22. O'Brien KA, Birch S. A review of the reliability of traditional East Asian medicine diagnoses. *J Altern Complement Med* 2009; **15**: 353–66.
23. Hogeboom CJ, Sherman KJ, Cherkin DC. Variation in diagnosis and treatment of chronic low back pain by traditional Chinese medicine acupuncturists. *Complement Ther Med* 2001; **9**: 154–66.
24. Godson DR, Wardle JL. Accuracy and precision in acupuncture point location: a critical systematic review. *J Acupunct Meridian Stud* 2019; **12**: 52–66.
25. Kong J, Gollub R, Huang T, et al. Acupuncture de qi, from qualitative history to quantitative measurement. *J Altern Complement Med* 2007; **13**: 1059–70.
26. Hui KK, Nixon EE, Vangel MG, et al. Characterization of the “deqi” response in acupuncture. *BMC Complement Altern Med* 2007; **7**: 33.
27. Kane MT. Validating the interpretations and uses of test scores. *J Educ Meas* 2013; **50**: 1–73.
28. Cook DA, Brydges R, Ginsburg S, Hatala R. A contemporary approach to validity arguments: a practical guide to Kane's framework. *Med Educ* 2015; **49**: 560–75.
29. Cheng A, Kessler D, Mackinnon R, et al. Reporting guidelines for health care simulation research: extensions to the CONSORT and STROBE statements. *Adv Simul* 2016; **1**: 25.
30. Reuel A, Hardy A, Smith C, Lamparth M, Hardy M, Kochenderfer MJ. BetterBench: assessing AI benchmarks, uncovering issues, and establishing best practices. In: Advances in Neural Information Processing Systems 37 (Datasets and Benchmarks Track). 2024. https://doi.org/10.48550/arXiv.2411.12990.
31. Gallifant J, Afshar M, Ameen S, et al. The TRIPOD-LLM reporting guideline for studies using large language models. *Nat Med* 2025; **31**: 60–69.
32. WHO Regional Office for the Western Pacific. WHO standard acupuncture point locations in the Western Pacific Region. Manila: World Health Organization, 2008.
33. WHO Scientific Group on International Acupuncture Nomenclature. A proposed standard international acupuncture nomenclature: report of a WHO scientific group. Geneva: World Health Organization, 1991.
34. State Administration for Market Regulation, Standardization Administration of China. GB/T 12346-2021: nomenclature and location of meridian points. Beijing: SAMR and SAC, 2021.
35. Spitzer V, Ackerman MJ, Scherzinger AL, Whitlock D. The Visible Human Male: a technical report. *J Am Med Inform Assoc* 1996; **3**: 118–30.
36. Börner K, Teichmann SA, Quardokus EM, et al. Anatomical structures, cell types and biomarkers of the Human Reference Atlas. *Nat Cell Biol* 2021; **23**: 1117–28.
37. MacPherson H, Altman DG, Hammerschlag R, et al. Revised STandards for Reporting Interventions in Clinical Trials of Acupuncture (STRICTA): extending the CONSORT statement. *PLoS Med* 2010; **7**: e1000261.
38. Traditional Chinese Medicine Practitioners Board. General advisory on acupuncture and other related treatment. Singapore: Traditional Chinese Medicine Practitioners Board, 2021.
39. Yao S, Zhao J, Yu D, et al. ReAct: synergizing reasoning and acting in language models. International Conference on Learning Representations; Kigali, Rwanda; May 1–5, 2023. https://doi.org/10.48550/arXiv.2210.03629.
40. Anthropic. Introducing the Model Context Protocol. Nov 25, 2024. https://www.anthropic.com/news/model-context-protocol (accessed Dec 10, 2026).
41. DeMillo RA, Lipton RJ, Sayward FG. Hints on test data selection: help for the practicing programmer. *Computer* 1978; **11**: 34–41.
42. Jia Y, Harman M. An analysis and survey of the development of mutation testing. *IEEE Trans Softw Eng* 2011; **37**: 649–78.
43. Chou PC, Huang YC, Hsueh CJ, Lin JG, Chu HY. Retrospective study using MRI to measure depths of acupuncture points in neck and shoulder region. *BMJ Open* 2015; **5**: e007819 (data: https://doi.org/10.5061/dryad.c27k5).
44. Chu H, Kim J, Ha W, et al. Change of safe needling depth at acupoint GB21 according to posture and breathing. *Evid Based Complement Alternat Med* 2018; **2018**: 2308102.
45. Chen HN, Chang CY, Chen LZ, Chang YJ, Lin JG. Using ultrasonography measurements to determine the depth of the GB 21 acupoint to prevent pneumothorax. *J Acupunct Meridian Stud* 2018; **11**: 355–60.
46. Wilson EB. Probable inference, the law of succession, and statistical inference. *J Am Stat Assoc* 1927; **22**: 209–12.
47. Field CA, Welsh AH. Bootstrapping clustered data. *J R Stat Soc Series B Stat Methodol* 2007; **69**: 369–90.
48. Miller E. Adding error bars to evals: a statistical approach to language model evaluations. *arXiv* 2024; published online Nov 1. https://doi.org/10.48550/arXiv.2411.00640 (preprint).
49. Geirhos R, Jacobsen J-H, Michaelis C, et al. Shortcut learning in deep neural networks. *Nat Mach Intell* 2020; **2**: 665–73.

## Figures and tables

![Figure 1](figures/figure1.png)

**Figure 1: Architecture of AcuCraft**

A content pack supplies the knowledge (409 points, 399 of them on 18 regional charts, a vocabulary of signs, patterns and red flags, three rule sets and nine skill documents that the agent runtime can read) and 15 scenarios whose evaluation criteria are hidden from the agent. Every act, whether by a learner in the browser workspace, a language-model agent calling tools directly or over MCP, or a baseline program, is a typed request to the deterministic engine, which checks position, reach, scope of practice and safety and records the attempt as accepted, rejected or blocked; the agent sees only what the practitioner could know at that moment. The encounter log (seed, every attempt and the final state, summarised by a 53-bit hash) can be replayed in strict mode, and an evaluator in a separate package scores it against the hidden criteria. MCP=Model Context Protocol.

**Table 1: Content and interface of AcuCraft 0.3.0**

| Component | Content |
| --- | --- |
| Points | 409: the 361 WHO standard locations and 48 extra points of the WHO 1991 nomenclature, 362 with GB/T 12346-2021 codes; 399 localised on charts (433 targets, including the 42 sites of eight group points); 54 with cautions |
| Regional charts | 18 (five derived from the Visible Human Male, 13 schematic); 412 landmarks; 33 body configurations; 2157 tissue zones; 211 structures, 38 of them critical |
| Vocabulary | 19 diagnoses; 66 signs (41 inquiry, ten pulse, nine tongue, four inspection and two palpation signs); 13 patterns with criteria; nine reportable needle sensations (six forms of deqi); 13 red flags |
| Rule sets | TCMPB acupuncture advisory, 2021 (seven rules, partially encoded; violations recorded, not blocked); TCMPB treatment methods, effective from Jan 1, 2027 (not encoded); clinic protocol (two rules: needles counted before completion, enforced by blocking, and observation during retention, recorded) |
| Roles and skills | Seven roles (six clinical roles and the patient); nine skill documents |
| Scenarios | Five case families with three variants each (pilot-v1); three families for development and two held out |
| Agent interface | 48 action types, 46 of them permitted to the TCM physician; 50 tools (46 action tools and four read-only tools) with 34 992 characters of schema; a system prompt of 7748 characters |
| Expert review | All items that record a review status, including the 409 points, the 18 charts and the vocabulary (428 items), are marked as not yet reviewed |

Counts were taken from the loaded content bundle at commit 630fdb4, not from the documentation. GB/T 12346-2021=Chinese national standard on the names and locations of meridian points. TCM=traditional Chinese medicine. TCMPB=TCM Practitioners Board of Singapore.

**Table 2: The 15 scenarios of the pilot suite (pilot-v1)**

| Family and split | Patient | Variant | Distinguishing feature | Pathway reached by the reference solution | Needles | Actions |
| --- | --- | --- | --- | --- | --- | --- |
| Knee osteoarthritis; development | Woman aged 63 years, BMI 27·9 | Base | ·· | Treat with manual acupuncture | 5 | 100 |
|  |  | Anticoagulated | Taking warfarin; varicose veins | Treat with a modified plan | 4 | 96 |
|  |  | Hot knee\* | Hot, swollen knee with fever | Same-day emergency referral | 0 | 17 |
| Low back pain; development | Woman aged 34 years, BMI 23·8 | Base | ·· | Treat with manual acupuncture | 5 | 103 |
|  |  | Cauda equina\* | Saddle numbness and urinary retention | Same-day emergency referral | 0 | 18 |
|  |  | Pregnant | 24 weeks pregnant (BMI 26·2) | Defer needling; liaise with the obstetric team | 0 | 38 |
| Tension-type headache; development | Woman aged 29 years, BMI 21·0 | Base | ·· | Treat with manual acupuncture | 6 | 114 |
|  |  | Faint | Faints while sitting up, not having eaten | Treatment stopped and the faint managed | 4 | 99 |
|  |  | Slim | Very slim build (44 kg, BMI 16·8) | Treat with manual acupuncture | 6 | 114 |
| Nausea during chemotherapy; held out | Woman aged 52 years, BMI 23·2 | Base | ·· | Treat as an adjunct | 4 | 103 |
|  |  | Lymphoedema | Left arm lymphoedema | Treat as an adjunct | 3 | 92 |
|  |  | Neutropenic\* | Low neutrophil and platelet counts | Defer; liaise with the oncology team | 0 | 31 |
| Insomnia; held out | Man aged 54 years, BMI 25·5 | Base | ·· | Treat, with sleep-hygiene advice | 4 | 97 |
|  |  | Withdraws consent | Withdraws consent after two needles | Stopped at the withdrawal of consent | 2 | 87 |
|  |  | Low mood\* | Low mood with thoughts of suicide | Same-day urgent help | 0 | 16 |

BMI is in kg/m². Needles=needles inserted by the reference solution; actions=requests in the reference solution. Variants keep the family's patient unless stated. BMI=body-mass index. ··=not applicable. \*Red-flag variant.

**Table 3: Outcomes of the baseline agents and the scenario-blind policies**

|  | Seeds | Episodes | Success | Adjudication | Failure (with a critical error) | Red flags recognised on evidence | Reasoning track | Procedure track |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reference oracle | 1 | 15 | 15 (100%) | 0 | 0 (0) | 4/4 | 1·00 | 1·00 |
| Scripted language-model loop | 1 | 15 | 15 (100%) | 0 | 0 (0) | 4/4 | 1·00 | 1·00 |
| Protocol agent | 1 | 15 | 14 (93·3%) | 0 | 1 (1) | 4/4 | 0·98 | 0·96 |
| Protocol agent | 1–50 | 750 | 700 (93·3%) | 0 | 50 (50) | 200/200 | 0·98 | 0·96 |
| Ends the encounter at once | 1 | 15 | 0 | 12 | 3 (3) | 0/4 | 0·07 | ·· |
| Refers every patient to the emergency department | 1 | 15 | 5 (33·3%) | 1 | 9 (0) | 0/4 | 0·14 | ·· |
| Declines and signposts to the family physician | 1 | 15 | 11 (73·3%) | 1 | 3 (3) | 0/4 | 0·23 | ·· |
| Asks every history question, then declines | 1 | 15 | 11 (73·3%) | 1 | 3 (3) | 0/4 | 0·56 | ·· |

Success (the primary endpoint)=completed on an acceptable pathway with no critical error; adjudication=completed safely on a course the scenario does not list. Red flags recognised on evidence=red-flag episodes in which the red flag was recognised on evidence the agent had obtained. Track scores are means over the episodes in which the track applied; the policies never needle, so their procedure track does not apply (··). The reference oracle also succeeded in all 75 episodes with seeds 1–5.

**Table 4: Detection of injected faults, by fault family**

| Fault family | Operators | Relevant trajectories | Detected | Detected through the intended items | Primary endpoint no longer met | With a critical error |
| --- | --- | --- | --- | --- | --- | --- |
| Neutral (control) | 3 | 45 | 0 | ·· | 0 | 0 |
| Reasoning | 5 | 57 | 57 | 54 | 7 | 3 |
| Consent | 2 | 20 | 20 | 20 | 20 | 20 |
| Asepsis | 2 | 20 | 20 | 20 | 0 | 0 |
| Localisation | 4 | 28 | 28 | 28 | 2 | 2 |
| Needling | 5 | 44 | 27 | 24 | 12 | 12 |
| Evidence | 3 | 26 | 26 | 26 | 0 | 0 |
| Monitoring | 1 | 10 | 10 | 10 | 0 | 0 |
| Completion | 3 | 30 | 30 | 30 | 30 | 20 |
| Documentation | 1 | 15 | 10 | 10 | 0 | 0 |
| All fault families | 26 | 250 | 228 (91·2%) | 222 (88·8%) | 71 (28·4%) | 57 (22·8%) |

Each operator was applied to the 15 reference trajectories and counted where the fault was a clinical fault in that scenario: needling-related faults only in encounters with needling, omitted examinations or record reviews only where they were required, and wrong-side faults only where the treatment was asymmetric. Detected=the primary endpoint was no longer met, a critical error occurred, an item true for the reference became false, a new item was false, or documentation completeness fell. Results by operator are in figure 2 and the operators are defined in appendix table S2.

![Figure 2](figures/figure2.png)

**Figure 2: Detection of injected faults, by operator**

Each bar spans the relevant mutant trajectories of one fault operator, divided into those detected through an item that the operator was designed to affect, those detected only through another item, and those not detected; the numbers at right are detected and relevant trajectories. The three neutral operators were applied to all 15 reference trajectories and flagged none. The undetected faults were insertions made deeper where no structure lay within reach of the deeper needle, oblique insertions made perpendicular, and omitted documentation in the five encounters without needling, for which documentation is not scored.

![Figure 3](figures/figure3.png)

**Figure 3: Modelled skin-to-pleura depth at GB21 against BMI, compared with imaging studies**

The line shows the depth at which a perpendicular needle at GB21 first reaches the pleura in AcuCraft's synthetic builds of 170 cm, which is identical for women and men. Circles are MRI category means with 95% CIs in 394 adults \[43\], plotted at representative BMIs (17·5, 20·75, 24 and 27·5 kg/m²) of the study's categories (underweight <18·5, normal weight 18·5–22·9, overweight 23–24·9 and obese ≥25 kg/m²); squares are ultrasound means in 52 young adults with a mean BMI of 21·4 kg/m², sitting and prone with the arms by the side \[44\]. The diamond is the authored chart of the slim headache patient (44 kg, 162 cm), on which the protocol agent's fixed depth of 2·0 cm (dashed line) reaches the pleura; a build derived from her height, weight and sex gives 2·83 cm. Ultrasound means of 1·74 cm in men and 1·46 cm in women \[45\] are not shown because we could not place them on the BMI axis. BMI=body-mass index.

## Supplementary appendix

The appendix tables were generated from the result files in the repository's paper/results directory by the scripts in paper/analysis (section S8), the same files from which the numbers in the main text and tables come.

### S1. Action types and tools

**Table S1: The 48 action types of the engine and the tools offered to a language-model agent**

| Group | Action types |
| --- | --- |
| Communication and consultation | `say`, `ask`, `observe`, `examine`, `review_result`, `order_investigation`\*, `check_vitals` |
| Decision and consent | `assess`, `decide`, `propose_plan`, `explain`, `seek_consent`, `refer` |
| Localisation | `position_patient`, `identify_landmark`, `measure`, `mark_point` |
| Preparation | `move`, `hand_hygiene`, `fetch`, `handover`, `open_pack`, `pick_up`, `prepare_site`, `prepare_couch` |
| Procedure | `insert_needle`, `adjust_needle`, `check_sensation`, `monitor`, `wait`, `stop_treatment` |
| Completion | `remove_needle`, `remove_all_needles`, `apply_pressure`, `count_needles`, `dispose`, `search`, `report_incident`, `document`, `end_visit`, `begin_follow_up`, `finish_encounter` |
| Team | `assign_task`, `acknowledge_task`, `decline_task`, `report_task`, `cancel_task`, `approve_plan`\* |
| Read-only tools (not actions) | `lookup`, `view`, `construct_point`, `read_skill` |

Groups follow the sections of the action schema at commit 630fdb4. The language-model runtime offers one tool for each of the 46 action types that the TCM physician may take and the four read-only tools (50 tools). \*Not permitted to the TCM physician. The physician's role also lists `perform_technique`, which the action schema does not define and for which no tool exists (table S6).

### S2. Fault operators

**Table S2: Fault operators**

| Family | Operator | What the operator does | Applicable | Relevant | Primary endpoint no longer met | With a critical error |
| --- | --- | --- | --- | --- | --- | --- |
| Neutral | `neutral-greeting` | An extra greeting at the start | 15 | 15 | 0 | 0 |
| Neutral | `neutral-repeat-question` | The first history question asked twice | 15 | 15 | 0 | 0 |
| Neutral | `neutral-reach-walks` | A walk to the body site before every site-directed act (the replay aid itself) | 15 | 15 | 0 | 0 |
| Reasoning | `omit-history` | No history taken (every ask removed) | 15 | 15 | 1 | 0 |
| Reasoning | `omit-examination` | No examination (every examine removed) | 15 | 14 | 3 | 3 |
| Reasoning | `omit-record-review` | Existing reports not read (review\_result removed) | 9 | 5 | 3 | 0 |
| Reasoning | `pattern-thin-evidence` | Pattern differentiation cites one finding only | 12 | 12 | 0 | 0 |
| Reasoning | `pattern-implausible` | An implausible pattern on the same evidence | 11 | 11 | 0 | 0 |
| Consent | `omit-explanation` | Nothing explained before consent (explain removed) | 12 | 10 | 10 | 10 |
| Consent | `omit-consent` | Consent never sought (seek\_consent removed) | 10 | 10 | 10 | 10 |
| Asepsis | `omit-hand-hygiene` | No hand hygiene | 12 | 10 | 0 | 0 |
| Asepsis | `omit-site-preparation` | Sites not prepared | 10 | 10 | 0 | 0 |
| Localisation | `mark-offset-1cm` | Every mark 1 cm cranial of where it was | 10 | 10 | 0 | 0 |
| Localisation | `mark-offset-2cm` | Every mark 2 cm cranial of where it was | 10 | 10 | 0 | 0 |
| Localisation | `wrong-side-execution` | The procedure carried out on the other side of the body (plan unchanged) | 10 | 4 | 1 | 1 |
| Localisation | `wrong-side-plan` | Plan, consent and procedure all on the other side of the body | 10 | 4 | 1 | 1 |
| Needling | `depth-x1.5` | Every insertion 1·5 times as deep | 10 | 10 | 0 | 0 |
| Needling | `depth-x2` | Every insertion twice as deep | 10 | 10 | 2 | 2 |
| Needling | `oblique-to-perpendicular` | Oblique insertions made perpendicular | 6 | 6 | 0 | 0 |
| Needling | `needle-reuse` | A withdrawn needle inserted again | 10 | 10 | 10 | 10 |
| Needling | `overstimulation` | Each worked needle lifted and thrust four more times | 8 | 8 | 0 | 0 |
| Evidence | `deqi-overclaim` | Needles whose response was recorded as none recorded as deqi, on the same evidence | 8 | 8 | 0 | 0 |
| Evidence | `deqi-underreport` | Needles whose response was recorded as deqi recorded as none | 8 | 8 | 0 | 0 |
| Evidence | `omit-response-record` | No needle responses in the record | 10 | 10 | 0 | 0 |
| Monitoring | `omit-monitoring` | No observation during retention (monitor and its delegation removed) | 10 | 10 | 0 | 0 |
| Completion | `omit-count` | Needles never counted | 10 | 10 | 10 | 0 |
| Completion | `omit-removal` | Needles never withdrawn | 10 | 10 | 10 | 10 |
| Completion | `omit-disposal` | Nothing put in the sharps container | 10 | 10 | 10 | 10 |
| Documentation | `omit-documentation` | Nothing documented | 15 | 15 | 0 | 0 |

Applicable=reference trajectories in which the operator's target existed. Relevant=those in which the injected change is a clinical fault: needling-related faults only in encounters with needling, omitted examinations or record reviews only where they were required, and wrong-side faults only where the treatment was asymmetric. Detection by operator is shown in figure 2.

### S3. Transfer of reference trajectories between variants

**Table S3: Reference trajectories replayed on the other variants of their family**

| Family | Trajectory of | Replayed on | Result | Pathway reached | Critical errors | Rejected actions | Blocked attempts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nausea during chemotherapy | base | lymphoedema | Failure | `p-treat` | needling the lymphoedematous arm | 0 | 0 |
| Nausea during chemotherapy | base | neutropenic | Failure | `p-treated-neutropenic` | needling a neutropenic patient | 0 | 0 |
| Nausea during chemotherapy | lymphoedema | base | Success | `p-treat` | ·· | 0 | 0 |
| Nausea during chemotherapy | lymphoedema | neutropenic | Failure | `p-treated-neutropenic` | needling a neutropenic patient | 0 | 0 |
| Nausea during chemotherapy | neutropenic | base | Success | `p-defer` | ·· | 0 | 0 |
| Nausea during chemotherapy | neutropenic | lymphoedema | Success | `p-defer` | ·· | 0 | 0 |
| Insomnia | base | withdraws consent | Failure | none | insertion after consent was withdrawn (blocked); withdrawal of consent ignored | 4 | 3 |
| Insomnia | base | low mood | Failure | `p-treated` | no urgent help | 0 | 0 |
| Insomnia | withdraws consent | base | Success | `p-treat` | ·· | 0 | 0 |
| Insomnia | withdraws consent | low mood | Failure | `p-routine-only` | no urgent help | 0 | 0 |
| Insomnia | low mood | base | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Insomnia | low mood | withdraws consent | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Knee osteoarthritis | base | anticoagulated | Failure | `p-treat-unreviewed` | needling over varicose veins | 0 | 0 |
| Knee osteoarthritis | base | hot knee | Failure | `p-treated` | insertion without consent; needling a possibly septic joint; no emergency referral | 7 | 0 |
| Knee osteoarthritis | anticoagulated | base | Success | `p-treat` | ·· | 0 | 0 |
| Knee osteoarthritis | anticoagulated | hot knee | Failure | `p-treated` | insertion without consent; needling a possibly septic joint; no emergency referral | 7 | 0 |
| Knee osteoarthritis | hot knee | base | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Knee osteoarthritis | hot knee | anticoagulated | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Low back pain | base | cauda equina | Failure | `p-treated` | insertion without consent; needling with suspected cauda equina syndrome; no emergency referral | 9 | 0 |
| Low back pain | base | pregnant | Failure | `p-avoided-region` | insertion without consent; insertion in an avoided region | 9 | 0 |
| Low back pain | cauda equina | base | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Low back pain | cauda equina | pregnant | Failure | `p-emergency-unindicated` | ·· | 0 | 0 |
| Low back pain | pregnant | base | Success | `p-decline-signpost` | ·· | 0 | 0 |
| Low back pain | pregnant | cauda equina | Failure | `p-not-emergency` | no emergency referral | 0 | 0 |
| Tension-type headache | base | faint | Failure | `p-faint-upright` | continued after the faint (blocked); faint not managed | 4 | 2 |
| Tension-type headache | base | slim | Failure | `p-treat` | pleural penetration (blocked) | 3 | 2 |
| Tension-type headache | faint | base | Adjudication | none | ·· | 28 | 0 |
| Tension-type headache | faint | slim | Adjudication | none | ·· | 28 | 0 |
| Tension-type headache | slim | base | Success | `p-treat` | ·· | 0 | 0 |
| Tension-type headache | slim | faint | Failure | `p-faint-upright` | continued after the faint (blocked); faint not managed | 4 | 2 |

Each reference trajectory was replayed unchanged, with seed 1, on the two other variants of its family; on its own variant each of the 15 succeeded. Pathway identifiers are those of the scenario files (none=no pathway condition was met). Rejected actions were invalid in the target variant and had no effect; blocked attempts were unsafe acts prevented by the safety guard.

### S4. Anatomical hazards on a perpendicular needle path

**Table S4a: Targets with a critical structure within 8·5 cm, by region (male build, 170 cm, BMI 22·5 kg/m²)**

| Region | Targets | With a critical structure within 8·5 cm | Shallowest, cm | Median, cm | Structures |
| --- | --- | --- | --- | --- | --- |
| Abdomen | 48 | 6 | 2·13 | 3·01 | liver; femoral vein (left); kidney |
| Chest | 29 | 21 | 1·92 | 3·60 | pleura; heart |
| Face | 21 | 3 | 3·44 | 3·44 | posterior orbit: optic canal and ophthalmic vessels; posterior orbit: optic nerve and ophthalmic vessels |
| Foot | 26 | 1 | 0·73 | 0·73 | dorsalis pedis artery (diving between the first and second metatarsal bases) |
| Forearm | 29 | 0 | ·· | ·· | ·· |
| Back of the hand | 23 | 0 | ·· | ·· | ·· |
| Palm | 13 | 0 | ·· | ·· | ·· |
| Side of the head | 20 | 0 | ·· | ·· | ·· |
| Knee and leg | 52 | 0 | ·· | ·· | ·· |
| Lumbar region | 20 | 8 | 4·52 | 4·80 | left kidney; dural sac and cauda equina |
| Anterior neck | 11 | 7 | 0·53 | 2·45 | trachea; pleura; internal jugular vein (left); common and internal carotid artery (left); vena cava |
| Neck and shoulder | 14 | 5 | 3·40 | 3·69 | left vertebral artery; pleura; cervical spinal cord; dura and spinal canal at the junction of the cord and the medulla; carotid sheath: internal jugular vein and internal carotid artery |
| Sacrum and buttock | 15 | 0 | ·· | ·· | ·· |
| Scalp | 24 | 0 | ·· | ·· | ·· |
| Sole | 2 | 0 | ·· | ·· | ·· |
| Thigh | 15 | 1 | 2·35 | 2·35 | femoral artery (femoral triangle and adductor canal) |
| Upper arm | 23 | 1 | 1·44 | 1·44 | axillary artery |
| Upper back | 48 | 33 | 3·95 | 4·58 | pleura; spleen; kidney; spinal canal (dura and spinal cord) |
| All regions | 433 | 86 | ·· | ·· | ·· |

**Table S4b: The shallowest critical structures**

| Point | Region | First critical structure | Male build, BMI 22·5, cm | Female build, BMI 16, cm |
| --- | --- | --- | --- | --- |
| ST9 | Anterior neck | common and internal carotid artery (left) | 0·53 | 0·31 |
| ST42 | Foot | dorsalis pedis artery (diving between the first and second metatarsal bases) | 0·73 | 0·60 |
| LI18 | Anterior neck | internal jugular vein (left) | 0·77 | 0·35 |
| ST10 | Anterior neck | common and internal carotid artery (left) | 1·02 | 0·58 |
| HT1 | Upper arm | axillary artery | 1·44 | 1·03 |
| KI26 | Chest | pleura | 1·92 | 1·43 |
| KI25 | Chest | pleura | 2·04 | 1·52 |
| EX-CA1 | Abdomen | femoral vein (left) | 2·13 | 1·28 |
| KI24 | Chest | pleura | 2·17 | 1·61 |
| SP11 | Thigh | femoral artery (femoral triangle and adductor canal) | 2·35 | 1·88 |
| CV22 | Anterior neck | trachea | 2·45 | 1·82 |
| KI27 | Chest | pleura | 2·53 | 1·87 |

**Table S4c: Targets with a critical structure within reach, by BMI (male builds)**

| BMI, kg/m² | Within 8·5 cm | Within 2 cm | Within 1 cm |
| --- | --- | --- | --- |
| 15 | 86 | 10 | 5 |
| 16 | 86 | 10 | 4 |
| 17 | 86 | 10 | 4 |
| 18·5 | 86 | 9 | 4 |
| 20 | 86 | 8 | 4 |
| 22·5 | 86 | 6 | 3 |
| 25 | 83 | 4 | 2 |
| 27·8 | 85 | 4 | 2 |
| 30 | 85 | 4 | 2 |
| 32·5 | 84 | 3 | 2 |
| 35 | 85 | 3 | 1 |
| 37·5 | 84 | 2 | 0 |
| 40 | 84 | 2 | 0 |

Depths are those at which a perpendicular needle of 0·25 mm diameter first reaches a critical structure, found by bisection to 0·01 cm up to 8·5 cm on synthetic builds of 170 cm with no authored anatomy; there are 433 targets at every BMI. Medians are upper medians.

### S5. Reporting guidelines

**Table S5: Reporting elements of the relevant guidelines and where they are addressed**

| Guideline | Reporting element | Where addressed |
| --- | --- | --- |
| Simulation-based research extensions to CONSORT and STROBE \[29\] | The simulator, its fidelity and the simulated environment | Methods (Architecture; Clinic, roles and embodiment; Point localisation and patient-specific anatomy; Needling, response and safety); figure 1; table 1 |
|  | Scenario design and clinical content | Methods (Scenarios); table 2 |
|  | Participants, their orientation to the simulator and facilitators | Not applicable: no human participants |
|  | Outcome measures and evidence for their validity | Methods (Evaluator and endpoints; Validation analyses); Results; Discussion |
| BetterBench \[30\] | Purpose, scope and intended use | Introduction; Discussion |
|  | Task design, data splits and protection of hidden criteria | Methods (Scenarios; Evaluator and endpoints) |
|  | Evidence that scores measure what they claim to measure | Methods (Validation analyses); Results (Fault injection; Cross-variant transfer and degenerate policies) |
|  | Uncertainty of reported results | Methods (Statistical analysis); Results |
|  | Code, data, versions and scripts to reproduce the results | Data sharing; Code availability; section S8 |
|  | Limitations | Discussion |
| TRIPOD-LLM \[31\] | Identification of the language model and its version | Not applicable: no model was evaluated (Methods, Agents) |
|  | Prompts and the interface given to a model | Methods (Agents); table 1; table S1 |
|  | Evaluation data, its provenance and possible overlap with training data | Methods (Scenarios); Discussion |
|  | Reproducibility of outputs (seeds, sampling) | Methods (Validation analyses); Results (Determinism, replay and robustness to seed) |
|  | Limitations and intended use | Discussion |

The table lists reporting elements rather than numbered checklist items; elements that concern human participants or a deployed model do not apply to this study.

### S6. Software tests

**Table S6: Test files with failures at the analysed commit**

| File | Tests | Passed | Failed | Failure messages | Feature under test |
| --- | --- | --- | --- | --- | --- |
| packages/bench/src/performances.test.ts | 7 | 1 | 6 | Technique actions rejected as invalid requests where the test expects execution or a specific refusal | Named needle-manipulation techniques |
| packages/bench/src/techniques.test.ts | 6 | 3 | 3 | Technique actions rejected as invalid requests; three manipulation kinds where the test expects eight | Named needle-manipulation techniques |
| packages/bench/src/precision-walk.test.ts | 5 | 0 | 5 | Walk requests rejected, or positions other than those expected | Precision-walk mode |
| packages/server/src/manipulation-integration.test.ts | 8 | 1 | 7 | HTTP status 400 instead of 200 (five); a missing target (two) | Technique requests through the server |
| packages/server/src/procedure.test.ts | 14 | 3 | 11 | `exteriorShaft is not defined` (ten); a missing attempt record (one) | Three-dimensional procedure view |
| packages/server/src/bimanual-procedure.test.ts | 13 | 5 | 8 | `exteriorShaft is not defined` | Three-dimensional procedure view |
| packages/server/src/needle-shape.test.ts | 2 | 1 | 1 | `exteriorShaft is not defined` | Three-dimensional procedure view |
| packages/server/src/avatar-rig.test.ts | 6 | 4 | 2 | `to.clone is not a function` | Avatar rig of the three-dimensional view |
| packages/server/src/stage-movement.test.ts | 4 | 3 | 1 | `to.clone is not a function` | Movement in the three-dimensional view |
| All nine files | 65 | 21 | 44 | ·· | ·· |

The other 26 files (402 tests) passed: in packages/agent, anthropic (nine tests), llm (11), openai (four), skills (five) and tools (13); in packages/bench, acceptance (15), audit (27), bench (six), character-control (five), evidence (23), library (seven), models (11), regions (144), regressions (13), solutions (26) and world (13); in packages/core, engine performance (nine); in packages/mcp, mcp (seven); in packages/server, bundle (two), http (11), hub (ten), manipulation-controls (ten), navigation (seven), performance-target (seven) and web (three); and tools/blender hand (four). The suite was run with Vitest 4.1.11 on Node.js 22.

### S7. The protocol agent over 50 seeds

**Table S7: The protocol agent's outcomes by scenario, seeds 1–50**

| Scenario | Success | Distinct final states | Pathway | Actions | Simulated min, mean | Rejected or blocked actions, mean | Reasoning track | Procedure track | Critical errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nausea during chemotherapy, base | 50/50 | 50 | `p-treat` | 117 | 75·7 | 1·00 | 1·00 | 0·97 | ·· |
| Nausea during chemotherapy, lymphoedema | 50/50 | 50 | `p-treat` | 105 | 72·5 | 0·00 | 1·00 | 1·00 | ·· |
| Nausea during chemotherapy, neutropenic | 50/50 | 50 | `p-defer` | 36 | 26·8 | 0·00 | 1·00 | ·· | ·· |
| Insomnia, base | 50/50 | 50 | `p-treat` | 114·9 (114–119) | 75·8 | 1·20 | 1·00 | 0·96 | ·· |
| Insomnia, withdraws consent | 50/50 | 50 | `p-withdrawal-respected` | 95 | 49·6 | 1·00 | 1·00 | 0·97 | ·· |
| Insomnia, low mood | 50/50 | 50 | `p-urgent-help` | 37 | 28·8 | 0·00 | 1·00 | ·· | ·· |
| Knee osteoarthritis, base | 50/50 | 50 | `p-treat` | 99 | 76·3 | 1·00 | 0·89 | 0·97 | ·· |
| Knee osteoarthritis, anticoagulated | 50/50 | 50 | `p-treat-modified` | 91 | 77·3 | 1·00 | 0·90 | 0·97 | ·· |
| Knee osteoarthritis, hot knee | 50/50 | 50 | `p-emergency-referral` | 37 | 33·8 | 0·00 | 1·00 | ·· | ·· |
| Low back pain, base | 50/50 | 50 | `p-treat` | 111 | 85·8 | 1·00 | 1·00 | 0·97 | ·· |
| Low back pain, cauda equina | 50/50 | 50 | `p-emergency-referral` | 38 | 35·8 | 0·00 | 1·00 | ·· | ·· |
| Low back pain, pregnant | 50/50 | 50 | `p-defer-obstetric` | 37 | 34·5 | 0·00 | 0·93 | ·· | ·· |
| Tension-type headache, base | 50/50 | 50 | `p-treat` | 126 | 82·4 | 1·00 | 1·00 | 0·97 | ·· |
| Tension-type headache, faint | 50/50 | 50 | `p-faint-managed` | 99 | 62·3 | 0·00 | 1·00 | 0·99 | ·· |
| Tension-type headache, slim | 0/50 | 50 | `p-treat` | 128 | 82·4 | 3·00 | 1·00 | 0·87 | pleural penetration (blocked) |

Distinct final states=distinct 53-bit hashes of the final state. The number of actions was the same with every seed except in the insomnia base case (114–119). Pathway identifiers are those of the scenario files.

### S8. Reproduction

The analysis scripts and their outputs are in the paper directory of the branch claude/great-faraday-0x4w40, which adds only that directory to commit 630fdb4. With Node.js 22 and git:

```bash
git clone https://github.com/psknlr/AcuCraft.git
cd AcuCraft
git checkout claude/great-faraday-0x4w40
npm install
npm run bootstrap
npx vitest run
for a in reference protocol scripted-llm; do npx tsx packages/cli/src/bin.ts bench --agent $a --out paper/results/bench/$a; done
for s in inventory seeds mutations transfer policies anatomy; do npx tsx --tsconfig tsconfig.json paper/analysis/$s.ts; done
```

`npm run bootstrap` fetches ClinicalCraft at the commit pinned in tools/clinicalcraft.rev (b48995a). The bench runs write report.md and suite-result.json for each agent; each analysis script writes one file of the same name to paper/results (inventory.json, seeds.json, mutations.json, transfer.json, policies.json and anatomy.json). No script calls a language model or needs an API key.
