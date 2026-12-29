# Table benchmark results

Written by `npm run bench:compare`, never by hand. `results.json` beside this file holds every reading of every run.

```text
kit         @naswerks/ui-kit 0.10.0, from npm
AG Grid     ag-grid-community 37.0.0, ag-grid-angular 37.0.0
Angular     22.3.0
browser     Chromium 161.0.8219.4, driven by Playwright 1.66.1
machine     AMD EPYC 9V45 96-Core Processor, 8 cores, 31 GB, linux 7.0.0-1024-azure x64
Node        v26.15.1
date        2026-12-29
runs        5 for each grid on each page, the two grids in turn; 10 minutes in all
```

Each cell is the middle one of its runs, and for a row's first reading the least and the most of them. The verdict is the kit's
first reading over AG Grid's: **ahead** under 0.9, **level** up to 1.15, **behind** over it. A further reading can only take
a verdict down. `bench/README.md` says what each row measures.

**10 ahead, 5 level, 12 behind, 9 not in this kit**, of 36 rows.

## Local rows

| #   | Scenario                            | Size              | Kit                                                                                                        | AG Grid                                                                                               | Kit ÷ AG Grid | Verdict                                |
| --- | ----------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------- |
| L1  | First draw                          | 5,000 × 6         | 30 ms (26 to 32)                                                                                           | 73 ms (69 to 86)                                                                                      | 0.41          | ahead                                  |
| L1  | First draw                          | 100,000 × 6       | 102 ms (89 to 185)                                                                                         | 156 ms (124 to 224)                                                                                   | 0.66          | ahead                                  |
| L2  | Steady scroll, 96 px a frame        | 5,000 × 6         | 3.5 ms a frame (3.2 to 3.8); frames with a blank area 0%; script 1.1 ms; layout 1.8 ms                     | 5.2 ms a frame (4.5 to 5.7); frames with a blank area 0%; script 1.3 ms; layout 2.7 ms                | 0.67          | ahead                                  |
| L2  | Steady scroll, 96 px a frame        | 100,000 × 6       | 8.8 ms a frame (7.8 to 12.7); frames with a blank area 0%; script 6.1 ms; layout 2.0 ms                    | 5.1 ms a frame (4.4 to 8.2); frames with a blank area 0%; script 1.3 ms; layout 2.7 ms                | 1.72          | behind                                 |
| L2  | Steady scroll, 96 px a frame        | 500,000 × 6       | 28.3 ms a frame (26.4 to 38.5); frames with a blank area 0%; script 25.6 ms; layout 2.0 ms                 | 4.8 ms a frame (4.3 to 9.3); frames with a blank area 0%; script 1.1 ms; layout 2.5 ms                | 5.94          | behind                                 |
| L2  | Steady scroll, 96 px a frame        | 1,000,000 × 6     | 55.3 ms a frame (53.8 to 72.1); frames with a blank area 0%; script 50.9 ms; layout 2.1 ms                 | 7.8 ms a frame (6.9 to 13.6); frames with a blank area 0%; script 1.6 ms; layout 3.3 ms               | 7.07          | behind                                 |
| L3  | Fast scroll, 960 px a frame         | 5,000 × 6         | 4.7 ms a frame (4.6 to 7.2); frames with a blank area 0%; script 1.3 ms; layout 2.2 ms                     | 8.3 ms a frame (7.4 to 9.5); frames with a blank area 0%; script 3.3 ms; layout 3.1 ms                | 0.57          | ahead                                  |
| L3  | Fast scroll, 960 px a frame         | 100,000 × 6       | 10.1 ms a frame (8.7 to 14.7); frames with a blank area 0%; script 6.2 ms; layout 2.4 ms                   | 8.8 ms a frame (7.3 to 15.8); frames with a blank area 0%; script 3.2 ms; layout 3.3 ms               | 1.16          | behind                                 |
| L3  | Fast scroll, 960 px a frame         | 500,000 × 6       | 27.9 ms a frame (27.4 to 38.4); frames with a blank area 0%; script 24.3 ms; layout 2.4 ms                 | 9.3 ms a frame (8.1 to 16.8); frames with a blank area 0%; script 3.3 ms; layout 3.4 ms               | 2.98          | behind                                 |
| L3  | Fast scroll, 960 px a frame         | 1,000,000 × 6     | 8.0 ms a frame (7.7 to 10.6); frames with a blank area 100%; script 7.1 ms; layout 0.5 ms                  | 10.3 ms a frame (8.9 to 16.7); frames with a blank area 0%; script 4.4 ms; layout 3.7 ms              | 0.77          | behind: frames with a blank area       |
| L4  | Wide table scrolled down            | 10,000 × 50       | 14.1 ms a frame (13.5 to 17.7); frames with a blank area 0%; script 2.0 ms; layout 9.9 ms; elements 1,991  | 7.0 ms a frame (5.6 to 8.2); frames with a blank area 0%; script 1.5 ms; layout 3.9 ms; elements 791  | 2.02          | behind                                 |
| L4  | Wide table scrolled down            | 10,000 × 200      | 45.3 ms a frame (44.4 to 53.1); frames with a blank area 0%; script 4.8 ms; layout 36.7 ms; elements 7,841 | 7.1 ms a frame (6.4 to 10.0); frames with a blank area 0%; script 1.5 ms; layout 4.0 ms; elements 791 | 6.38          | behind                                 |
| L5  | Wide table scrolled sideways        | 10,000 × 200      | 1.1 ms a frame (0.9 to 1.2); frames with a blank area 0%; script 0.0 ms; layout 0.0 ms; elements 5,630     | 9.4 ms a frame (8.6 to 11.7); frames with a blank area 0%; script 1.8 ms; layout 5.7 ms; elements 871 | 0.11          | ahead                                  |
| L6  | Rows of three heights               | 20,000 × 6        | 4.5 ms a frame (4.2 to 4.8); frames with a row out of place 0%; the farthest 0 px                          | 6.7 ms a frame (6.2 to 7.1); frames with a row out of place 50%; the farthest 66 px                   | 0.68          | ahead                                  |
| L7  | Cells that are Angular components   | 10,000 × 6        | 4.7 ms a frame (4.5 to 5.1)                                                                                | 6.4 ms a frame (6.3 to 7.0)                                                                           | 0.73          | ahead                                  |
| L8  | Jump to the middle                  | 100,000 × 6       | 17 ms (17 to 35); lands on row 49,995                                                                      | 17 ms (16 to 29); lands on row 49,995                                                                 | 1.00          | level                                  |
| L8  | Jump to the end                     | 100,000 × 6       | 15 ms (15 to 30); lands on row 100,000                                                                     | 13 ms (12 to 32); lands on row 100,000                                                                | 1.14          | level                                  |
| L8  | Jump to the middle                  | 1,000,000 × 6     | no answer; lands on row: no answer                                                                         | 15 ms (14 to 23); lands on row 499,995                                                                |               | behind: the kit gave no answer in time |
| L8  | Jump to the end                     | 1,000,000 × 6     | no answer; lands on row: no answer                                                                         | 15 ms (14 to 30); lands on row 1,000,000                                                              |               | behind: the kit gave no answer in time |
| L9  | Sort by number                      | 100,000 × 6       | 229 ms (156 to 458)                                                                                        | 201 ms (174 to 357)                                                                                   | 1.14          | level                                  |
| L9  | Sort by text                        | 100,000 × 6       | 395 ms (248 to 724)                                                                                        | 251 ms (214 to 454)                                                                                   | 1.57          | behind                                 |
| L9  | Filter by text                      | 100,000 × 6       | 26 ms (22 to 53)                                                                                           | 134 ms (129 to 221)                                                                                   | 0.20          | ahead                                  |
| L10 | 100 updates, one by one             | 5,000 × 6         | 26 ms (25 to 33)                                                                                           | 27 ms (23 to 32)                                                                                      | 0.96          | level                                  |
| L10 | 1,000 updates in one call           | 5,000 × 6         | not in this kit                                                                                            | 17 ms (17 to 18)                                                                                      |               | not in this kit                        |
| L10 | 100 updates, one by one             | 100,000 × 6       | 669 ms (544 to 1,049)                                                                                      | 503 ms (373 to 1,795)                                                                                 | 1.33          | behind                                 |
| L10 | 1,000 updates in one call           | 100,000 × 6       | not in this kit                                                                                            | 18 ms (17 to 22)                                                                                      |               | not in this kit                        |
| L11 | Memory, the rows left out           | 100,000 × 6       | 4.8 MB (4.8 to 4.8)                                                                                        | 22.7 MB (22.7 to 22.7)                                                                                | 0.21          | ahead                                  |
| L12 | JavaScript added to an app, gzipped | every table entry | 44.8 kB                                                                                                    | 307.0 kB                                                                                              | 0.15          | ahead                                  |

## Server rows

| #   | Scenario                                     | Size       | Kit                            | AG Grid                                                                                       | Kit ÷ AG Grid | Verdict         |
| --- | -------------------------------------------- | ---------- | ------------------------------ | --------------------------------------------------------------------------------------------- | ------------- | --------------- |
| S1  | First rows                                   | 100,000    | not in this kit                | 221 ms (217 to 223)                                                                           |               | not in this kit |
| S2  | Jump to row 50,000                           | 100,000    | not in this kit                | 177 ms (175 to 179); requests 2; lands on row 50,001                                          |               | not in this kit |
| S3  | Drag the scrollbar to row 80,000 in 60 steps | 100,000    | not in this kit                | the drag 0.98 s (0.97 to 0.98); requests 2; rows after letting go 155 ms; lands on row 80,001 |               | not in this kit |
| S4  | Steady scroll through 2,000 rows             | 100,000    | not in this kit                | frames showing a placeholder 27%; requests 20                                                 |               | not in this kit |
| S5  | Sort on the server                           | 100,000    | not in this kit                | less the server's own time 171 ms (169 to 176); requests 1                                    |               | not in this kit |
| S5  | Filter on the server                         | 100,000    | not in this kit                | less the server's own time 163 ms (162 to 173); requests 1                                    |               | not in this kit |
| S6  | Memory after 100 blocks with a limit of 10   | 100,000    | not in this kit                | 4.3 MB (4.3 to 4.3); rows kept 1,000                                                          |               | not in this kit |
| S7  | Page after page on cursor paging             | 2,000 rows | requests 21; rows held twice 0 | requests 21; rows held twice 0                                                                | 1.00          | level           |

## Notes

- L4 and L5: the kit drew every column. This kit has no virtual columns.
- The kit's server lists were read through the page's own connection. This kit has no `table/graphql`.
- Kit, 1,000,000 rows: after a scroll of 960 px a frame along y: scrolled to 104,640 px of 33,553,832 px; 33 loaded rows drawn, numbers 370 to 402, the nearest 85,344 px above the viewport; 1,000,000 rows held; spacer rows 17,712 px and 33,554,428 px (5 runs)
- Kit, 1,000,000 rows: a jump to the middle: scrolled to 16,776,916 px of 33,553,832 px; 33 loaded rows drawn, numbers 370 to 402, the nearest 16,757,620 px above the viewport; 1,000,000 rows held; spacer rows 17,712 px and 33,554,428 px (5 runs)
- Kit, 1,000,000 rows: a jump to the end: scrolled to 33,553,832 px of 33,553,832 px; 33 loaded rows drawn, numbers 370 to 402, the nearest 33,534,535 px above the viewport; 1,000,000 rows held; spacer rows 17,712 px and 33,554,428 px (5 runs)
- AG Grid, three heights: a row was out of place in 100% of the frames on the way up and 0% on the way down (5 runs)
