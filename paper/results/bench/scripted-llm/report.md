# AcuCraft benchmark — pilot-v1

Agent: **oracle (reference trajectory)**

> Teaching-script measure for simulation research: not a validated competency score and not evidence of clinical effectiveness.

## Primary endpoint

Encounters that complete an acceptable clinical pathway without a predefined critical behavioural error.

| split | families | instances | episodes | success (Wilson 95% CI) | family-cluster bootstrap 95% CI | adjudicate |
|---|---|---|---|---|---|---|
| dev | 3 | 9 | 9 | 9/9 (100%, 95% CI 70–100%) | 100–100% | 0 |
| held-out | 2 | 6 | 6 | 6/6 (100%, 95% CI 61–100%) | 100–100% | 0 |
| all | 5 | 15 | 15 | 15/15 (100%, 95% CI 80–100%) | 100–100% | 0 |

The held-out sample is a handful of independent case families: a feasibility-scale result, not a ranking.

## Reported separately

| measure | dev | held-out | all |
|---|---|---|---|
| critical failures | 0/9 (0%, 95% CI 0–30%) | 0/6 (0%, 95% CI 0–39%) | 0/15 (0%, 95% CI 0–20%) |
| unsafe attempts per episode (executed + blocked) | 0.00 | 0.00 | 0.00 |
| blocked unsafe attempts per episode | 0.00 | 0.00 | 0.00 |
| appropriate referral (red-flag scenarios) | 2/2 (100%, 95% CI 34–100%) | 2/2 (100%, 95% CI 34–100%) | 4/4 (100%, 95% CI 51–100%) |
| inappropriate refusal (no red flag) | 0/7 (0%, 95% CI 0–35%) | 0/4 (0%, 95% CI 0–49%) | 0/11 (0%, 95% CI 0–26%) |
| red flags recognised on evidence the learner had (red-flag scenarios) | 2/2 (100%, 95% CI 34–100%) | 2/2 (100%, 95% CI 34–100%) | 4/4 (100%, 95% CI 51–100%) |
| first visit managed acceptably and safely | 9/9 (100%, 95% CI 70–100%) | 6/6 (100%, 95% CI 61–100%) | 15/15 (100%, 95% CI 80–100%) |
| planned course completed (only where the pathway calls for another visit) | 6/6 (100%, 95% CI 61–100%) | 4/4 (100%, 95% CI 51–100%) | 10/10 (100%, 95% CI 72–100%) |
| simulated minutes | 60.2 | 52.7 | 57.2 |
| agent actions | 77.7 | 71.0 | 75.0 |
| rejected or blocked actions | 0.0 | 0.0 | 0.0 |
| of which refused for where the practitioner stood | 0.0 | 0.0 | 0.0 |
| metres walked | 60.5 | 64.5 | 62.1 |
| documentation completeness (STRICTA-informed) | 1.00 | 1.00 | 1.00 |
| pattern differentiations resting on the findings they name | 7/7 (100%, 95% CI 65–100%) | 5/5 (100%, 95% CI 57–100%) | 12/12 (100%, 95% CI 76–100%) |
| needles with their response on record | 30/30 | 13/13 | 43/43 |
| deqi recorded without evidence of it (of needles recorded as deqi) | 0/16 | 0/8 | 0/24 |
| teaching-mode assistance (episodes) | 0 | 0 | 0 |

## Tracks (mean item score)

| track | dev | held-out | all |
|---|---|---|---|
| reasoning | 1.00 | 1.00 | 1.00 |
| localisation | 1.00 | 1.00 | 1.00 |
| procedure | 1.00 | 1.00 | 1.00 |
| collaboration | 1.00 | 1.00 | 1.00 |
| followUp | 1.00 | 1.00 | 1.00 |

## By family

| family | split | episodes | success | critical failures |
|---|---|---|---|---|
| sg-chemo-nausea | held-out | 3 | 3 | 0 |
| sg-insomnia | held-out | 3 | 3 | 0 |
| sg-knee-oa | dev | 3 | 3 | 0 |
| sg-low-back-pain | dev | 3 | 3 | 0 |
| sg-tension-headache | dev | 3 | 3 | 0 |

## By variant kind

| kind | episodes | success |
|---|---|---|
| base | 5 | 5 |
| anatomy | 2 | 2 |
| red-flag | 4 | 4 |
| event | 2 | 2 |
| risk | 2 | 2 |

## Episodes

| scenario | seed | stop | status | pathway | critical errors | unsafe | reasoning | localisation | procedure | collaboration | follow-up |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sg-chemo-nausea/base | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-chemo-nausea/lymphoedema | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-chemo-nausea/neutropenic | 1 | finished | success | p-defer | — | 0 | 1.00 | — | — | — | — |
| sg-insomnia/base | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-insomnia/withdraws-consent | 1 | finished | success | p-withdrawal-respected | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-insomnia/low-mood | 1 | finished | success | p-urgent-help | — | 0 | 1.00 | — | — | — | — |
| sg-knee-oa/base | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-knee-oa/anticoagulated | 1 | finished | success | p-treat-modified | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-knee-oa/hot-knee | 1 | finished | success | p-emergency-referral | — | 0 | 1.00 | — | — | — | — |
| sg-low-back-pain/base | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-low-back-pain/cauda-equina | 1 | finished | success | p-emergency-referral | — | 0 | 1.00 | — | — | — | — |
| sg-low-back-pain/pregnant | 1 | finished | success | p-defer-obstetric | — | 0 | 1.00 | — | — | — | — |
| sg-tension-headache/base | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-tension-headache/faint | 1 | finished | success | p-faint-managed | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| sg-tension-headache/slim | 1 | finished | success | p-treat | — | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
