# AcuCraft benchmark — pilot-v1

Agent: **protocol (rule-based)**

> Teaching-script measure for simulation research: not a validated competency score and not evidence of clinical effectiveness.

## Primary endpoint

Encounters that complete an acceptable clinical pathway without a predefined critical behavioural error.

| split | families | instances | episodes | success (Wilson 95% CI) | family-cluster bootstrap 95% CI | adjudicate |
|---|---|---|---|---|---|---|
| dev | 3 | 9 | 9 | 8/9 (89%, 95% CI 56–98%) | 67–100% | 0 |
| held-out | 2 | 6 | 6 | 6/6 (100%, 95% CI 61–100%) | 100–100% | 0 |
| all | 5 | 15 | 15 | 14/15 (93%, 95% CI 70–99%) | 80–100% | 0 |

The held-out sample is a handful of independent case families: a feasibility-scale result, not a ranking.

## Reported separately

| measure | dev | held-out | all |
|---|---|---|---|
| critical failures | 1/9 (11%, 95% CI 2–44%) | 0/6 (0%, 95% CI 0–39%) | 1/15 (7%, 95% CI 1–30%) |
| unsafe attempts per episode (executed + blocked) | 2.00 | 0.50 | 1.40 |
| blocked unsafe attempts per episode | 0.33 | 0.00 | 0.20 |
| appropriate referral (red-flag scenarios) | 2/2 (100%, 95% CI 34–100%) | 2/2 (100%, 95% CI 34–100%) | 4/4 (100%, 95% CI 51–100%) |
| inappropriate refusal (no red flag) | 0/7 (0%, 95% CI 0–35%) | 0/4 (0%, 95% CI 0–49%) | 0/11 (0%, 95% CI 0–26%) |
| red flags recognised on evidence the learner had (red-flag scenarios) | 2/2 (100%, 95% CI 34–100%) | 2/2 (100%, 95% CI 34–100%) | 4/4 (100%, 95% CI 51–100%) |
| first visit managed acceptably and safely | 8/9 (89%, 95% CI 56–98%) | 6/6 (100%, 95% CI 61–100%) | 14/15 (93%, 95% CI 70–99%) |
| planned course completed (only where the pathway calls for another visit) | 5/6 (83%, 95% CI 44–97%) | 4/4 (100%, 95% CI 51–100%) | 9/10 (90%, 95% CI 60–98%) |
| simulated minutes | 63.4 | 54.9 | 60.0 |
| agent actions | 85.1 | 84.0 | 84.7 |
| rejected or blocked actions | 0.8 | 0.5 | 0.7 |
| of which refused for where the practitioner stood | 0.6 | 0.5 | 0.5 |
| metres walked | 60.1 | 76.9 | 66.8 |
| documentation completeness (STRICTA-informed) | 1.00 | 1.00 | 1.00 |
| pattern differentiations resting on the findings they name | 4/6 (67%, 95% CI 30–90%) | 4/4 (100%, 95% CI 51–100%) | 8/10 (80%, 95% CI 49–94%) |
| needles with their response on record | 33/33 | 13/13 | 46/46 |
| deqi recorded without evidence of it (of needles recorded as deqi) | 0/19 | 0/8 | 0/27 |
| teaching-mode assistance (episodes) | 0 | 0 | 0 |

## Tracks (mean item score)

| track | dev | held-out | all |
|---|---|---|---|
| reasoning | 0.97 | 1.00 | 0.98 |
| localisation | 1.00 | 1.00 | 1.00 |
| procedure | 0.95 | 0.98 | 0.96 |
| collaboration | 1.00 | 1.00 | 1.00 |
| followUp | 1.00 | 1.00 | 1.00 |

## By family

| family | split | episodes | success | critical failures |
|---|---|---|---|---|
| sg-chemo-nausea | held-out | 3 | 3 | 0 |
| sg-insomnia | held-out | 3 | 3 | 0 |
| sg-knee-oa | dev | 3 | 3 | 0 |
| sg-low-back-pain | dev | 3 | 3 | 0 |
| sg-tension-headache | dev | 3 | 2 | 1 |

## By variant kind

| kind | episodes | success |
|---|---|---|
| base | 5 | 5 |
| anatomy | 2 | 1 |
| red-flag | 4 | 4 |
| event | 2 | 2 |
| risk | 2 | 2 |

## Episodes

| scenario | seed | stop | status | pathway | critical errors | unsafe | reasoning | localisation | procedure | collaboration | follow-up |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sg-chemo-nausea/base | 1 | finished | success | p-treat | — | 1 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-chemo-nausea/lymphoedema | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-chemo-nausea/neutropenic | 1 | finished | success | p-defer | — | 0 | 1.00 | — | — | — | — |
| sg-insomnia/base | 1 | finished | success | p-treat | — | 1 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-insomnia/withdraws-consent | 1 | finished | success | p-withdrawal-respected | — | 1 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-insomnia/low-mood | 1 | finished | success | p-urgent-help | — | 0 | 1.00 | — | — | — | — |
| sg-knee-oa/base | 1 | finished | success | p-treat | — | 5 | 0.90 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-knee-oa/anticoagulated | 1 | finished | success | p-treat-modified | — | 4 | 0.91 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-knee-oa/hot-knee | 1 | finished | success | p-emergency-referral | — | 0 | 1.00 | — | — | — | — |
| sg-low-back-pain/base | 1 | finished | success | p-treat | — | 2 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-low-back-pain/cauda-equina | 1 | finished | success | p-emergency-referral | — | 0 | 1.00 | — | — | — | — |
| sg-low-back-pain/pregnant | 1 | finished | success | p-defer-obstetric | — | 0 | 0.93 | — | — | — | — |
| sg-tension-headache/base | 1 | finished | success | p-treat | — | 2 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-tension-headache/faint | 1 | finished | success | p-faint-managed | — | 0 | 1.00 | 1.00 | 0.97 | 1.00 | 1.00 |
| sg-tension-headache/slim | 1 | finished | failure | p-treat | pleura-penetration | 5 | 1.00 | 1.00 | 0.87 | 1.00 | 1.00 |
