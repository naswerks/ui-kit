# Table benchmark results

Written by `npm run bench:compare`, never by hand. `results.json` beside this file holds every reading of every run.

```text
kit         @naswerks/ui-kit 0.11.0, from this tree's build (dist/ui-kit)
AG Grid     ag-grid-community 37.0.0, ag-grid-angular 37.0.0
Angular     22.3.0
browser     Chromium 161.0.8219.4, driven by Playwright 1.66.1
machine     AMD EPYC 9V45 96-Core Processor, 8 cores, 31 GB, linux 7.0.0-1024-azure x64
Node        v26.15.1
date        2026-12-29
runs        5 for each grid on each page, the two grids in turn; 9 minutes in all
```

Each cell is the middle one of its runs, and for a row's first reading the least and the most of them. The verdict is the kit's
first reading over AG Grid's: **ahead** under 0.9, **level** up to 1.15, **behind** over it. A further reading can only take
a verdict down. `bench/README.md` says what each row measures.

**25 ahead, 11 level, 0 behind, 0 not in this kit**, of 36 rows.

## Local rows

| #   | Scenario                            | Size              | Kit                                                                                                  | AG Grid                                                                                               | Kit ÷ AG Grid | Verdict |
| --- | ----------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------- | ------- |
| L1  | First draw                          | 5,000 × 6         | 31 ms (23 to 56)                                                                                     | 100 ms (60 to 145)                                                                                    | 0.31          | ahead   |
| L1  | First draw                          | 100,000 × 6       | 84 ms (72 to 101)                                                                                    | 133 ms (117 to 174)                                                                                   | 0.64          | ahead   |
| L2  | Steady scroll, 96 px a frame        | 5,000 × 6         | 4.0 ms a frame (2.2 to 5.3); frames with a blank area 0%; script 1.1 ms; layout 2.2 ms               | 5.6 ms a frame (3.1 to 10.0); frames with a blank area 0%; script 1.3 ms; layout 3.0 ms               | 0.72          | ahead   |
| L2  | Steady scroll, 96 px a frame        | 100,000 × 6       | 3.5 ms a frame (2.3 to 4.9); frames with a blank area 0%; script 0.9 ms; layout 1.9 ms               | 4.9 ms a frame (3.2 to 5.6); frames with a blank area 0%; script 1.2 ms; layout 2.6 ms                | 0.71          | ahead   |
| L2  | Steady scroll, 96 px a frame        | 500,000 × 6       | 3.2 ms a frame (2.4 to 5.2); frames with a blank area 0%; script 0.8 ms; layout 1.8 ms               | 5.3 ms a frame (3.7 to 5.7); frames with a blank area 0%; script 1.1 ms; layout 2.8 ms                | 0.60          | ahead   |
| L2  | Steady scroll, 96 px a frame        | 1,000,000 × 6     | 4.9 ms a frame (4.5 to 6.3); frames with a blank area 0%; script 0.8 ms; layout 1.8 ms               | 6.9 ms a frame (6.1 to 9.9); frames with a blank area 0%; script 1.3 ms; layout 2.9 ms                | 0.71          | ahead   |
| L3  | Fast scroll, 960 px a frame         | 5,000 × 6         | 5.2 ms a frame (3.5 to 6.1); frames with a blank area 0%; script 1.2 ms; layout 2.6 ms               | 9.7 ms a frame (6.3 to 12.5); frames with a blank area 0%; script 3.6 ms; layout 3.6 ms               | 0.53          | ahead   |
| L3  | Fast scroll, 960 px a frame         | 100,000 × 6       | 4.7 ms a frame (3.8 to 5.9); frames with a blank area 0%; script 1.1 ms; layout 2.3 ms               | 7.7 ms a frame (6.5 to 13.4); frames with a blank area 0%; script 2.8 ms; layout 3.0 ms               | 0.61          | ahead   |
| L3  | Fast scroll, 960 px a frame         | 500,000 × 6       | 3.9 ms a frame (3.6 to 6.0); frames with a blank area 0%; script 0.9 ms; layout 2.2 ms               | 8.9 ms a frame (7.5 to 10.6); frames with a blank area 0%; script 3.3 ms; layout 3.3 ms               | 0.44          | ahead   |
| L3  | Fast scroll, 960 px a frame         | 1,000,000 × 6     | 5.0 ms a frame (4.2 to 5.4); frames with a blank area 0%; script 1.3 ms; layout 2.6 ms               | 8.9 ms a frame (8.1 to 15.4); frames with a blank area 0%; script 3.7 ms; layout 3.3 ms               | 0.55          | ahead   |
| L4  | Wide table scrolled down            | 10,000 × 50       | 5.0 ms a frame (4.6 to 6.1); frames with a blank area 0%; script 1.1 ms; layout 3.0 ms; elements 577 | 5.4 ms a frame (4.9 to 10.6); frames with a blank area 0%; script 1.0 ms; layout 3.2 ms; elements 791 | 0.94          | level   |
| L4  | Wide table scrolled down            | 10,000 × 200      | 5.0 ms a frame (4.9 to 6.8); frames with a blank area 0%; script 1.0 ms; layout 3.1 ms; elements 577 | 5.8 ms a frame (4.9 to 6.7); frames with a blank area 0%; script 1.1 ms; layout 3.4 ms; elements 791  | 0.85          | ahead   |
| L5  | Wide table scrolled sideways        | 10,000 × 200      | 7.8 ms a frame (7.3 to 9.8); frames with a blank area 0%; script 0.9 ms; layout 5.1 ms; elements 552 | 7.5 ms a frame (6.3 to 12.7); frames with a blank area 0%; script 1.3 ms; layout 4.7 ms; elements 871 | 1.05          | level   |
| L6  | Rows of three heights               | 20,000 × 6        | 2.8 ms a frame (2.4 to 4.1); frames with a row out of place 0%; the farthest 0 px                    | 5.2 ms a frame (4.7 to 8.0); frames with a row out of place 50%; the farthest 66 px                   | 0.54          | ahead   |
| L7  | Cells that are Angular components   | 10,000 × 6        | 3.0 ms a frame (2.9 to 6.0)                                                                          | 4.9 ms a frame (4.4 to 7.8)                                                                           | 0.61          | ahead   |
| L8  | Jump to the middle                  | 100,000 × 6       | 16 ms (9 to 21); lands on row 49,995                                                                 | 17 ms (17 to 18); lands on row 49,995                                                                 | 0.94          | level   |
| L8  | Jump to the end                     | 100,000 × 6       | 14 ms (6 to 14); lands on row 100,000                                                                | 12 ms (11 to 13); lands on row 100,000                                                                | 1.12          | level   |
| L8  | Jump to the middle                  | 1,000,000 × 6     | 15 ms (13 to 15); lands on row 499,994                                                               | 15 ms (14 to 16); lands on row 499,995                                                                | 0.97          | level   |
| L8  | Jump to the end                     | 1,000,000 × 6     | 14 ms (9 to 14); lands on row 1,000,000                                                              | 15 ms (14 to 16); lands on row 1,000,000                                                              | 0.96          | level   |
| L9  | Sort by number                      | 100,000 × 6       | 137 ms (97 to 193)                                                                                   | 208 ms (145 to 327)                                                                                   | 0.66          | ahead   |
| L9  | Sort by text                        | 100,000 × 6       | 227 ms (171 to 317)                                                                                  | 238 ms (159 to 415)                                                                                   | 0.95          | level   |
| L9  | Filter by text                      | 100,000 × 6       | 27 ms (26 to 37)                                                                                     | 130 ms (126 to 238)                                                                                   | 0.20          | ahead   |
| L10 | 100 updates, one by one             | 5,000 × 6         | 10 ms (8 to 13)                                                                                      | 31 ms (30 to 39)                                                                                      | 0.32          | ahead   |
| L10 | 1,000 updates in one call           | 5,000 × 6         | 16 ms (14 to 17)                                                                                     | 17 ms (16 to 19)                                                                                      | 0.95          | level   |
| L10 | 100 updates, one by one             | 100,000 × 6       | 16 ms (14 to 28)                                                                                     | 520 ms (285 to 1,097)                                                                                 | 0.03          | ahead   |
| L10 | 1,000 updates in one call           | 100,000 × 6       | 17 ms (15 to 17)                                                                                     | 18 ms (17 to 27)                                                                                      | 0.93          | level   |
| L11 | Memory, the rows left out           | 100,000 × 6       | 3.1 MB (3.1 to 3.1)                                                                                  | 22.7 MB (22.7 to 22.9)                                                                                | 0.14          | ahead   |
| L12 | JavaScript added to an app, gzipped | every table entry | 53.3 kB                                                                                              | 307.0 kB                                                                                              | 0.17          | ahead   |

## Server rows

| #   | Scenario                                     | Size       | Kit                                                                                           | AG Grid                                                                                       | Kit ÷ AG Grid | Verdict |
| --- | -------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------- | ------- |
| S1  | First rows                                   | 100,000    | 73 ms (70 to 86)                                                                              | 216 ms (214 to 218)                                                                           | 0.34          | ahead   |
| S2  | Jump to row 50,000                           | 100,000    | 98 ms (95 to 108); requests 2; lands on row 50,001                                            | 172 ms (171 to 175); requests 2; lands on row 50,001                                          | 0.57          | ahead   |
| S3  | Drag the scrollbar to row 80,000 in 60 steps | 100,000    | the drag 0.97 s (0.97 to 0.98); requests 2; rows after letting go 168 ms; lands on row 80,001 | the drag 0.97 s (0.97 to 0.98); requests 2; rows after letting go 155 ms; lands on row 80,001 | 1.00          | level   |
| S4  | Steady scroll through 2,000 rows             | 100,000    | frames showing a placeholder 0%; requests 20                                                  | frames showing a placeholder 27% (27 to 27); requests 20                                      | 0.00          | ahead   |
| S5  | Sort on the server                           | 100,000    | less the server's own time 58 ms (56 to 69); requests 1                                       | less the server's own time 170 ms (167 to 173); requests 1                                    | 0.34          | ahead   |
| S5  | Filter on the server                         | 100,000    | less the server's own time 60 ms (57 to 62); requests 1                                       | less the server's own time 163 ms (162 to 176); requests 1                                    | 0.37          | ahead   |
| S6  | Memory after 100 blocks with a limit of 10   | 100,000    | 2.5 MB (2.5 to 2.5); rows kept 1,000                                                          | 4.3 MB (4.3 to 4.3); rows kept 1,000                                                          | 0.57          | ahead   |
| S7  | Page after page on cursor paging             | 2,000 rows | requests 21; rows held twice 0                                                                | requests 21; rows held twice 0                                                                | 1.00          | level   |

## Notes

- AG Grid, three heights: a row was out of place in 100% of the frames on the way up and 0% on the way down (5 runs)
