## Charting appendix — data visualizations

This appendix gives chart specifications for the charts and graphs that the report should include. Each specification states what data it uses, what the axes are, and how the visual is unique. No chart image is included yet. The chart images are placeholders.

Status: PLANNED from the codebase and earlier verification evidence.

### Chart 1 — Daily focus minutes, sessions, and XP

Purpose: show how a user's daily focus time, completed sessions, and earned XP change over time.

Source: `GET /api/stats/daily`.

Table — Daily chart fields

| Field | Meaning |
|---|---|
| day | Date |
| sessions | Session count for the day |
| completed | Completed session count for the day |
| xp | XP earned for the day |
| focusMinutes | Focus minutes for qualifying completed sessions for the day |

Chart type: multi-series line chart with two vertical scales.

- Left scale: focus minutes
- Right scale: sessions and XP, where XP is scaled to fit the same panel

Unique representation:
- Focus minutes are drawn as a filled area.
- Sessions are drawn as a thin line.
- XP is drawn as dots sized by amount.
- Days with no session row in the response are drawn as blank space so the chart does not invent activity.

Status: PLANNED.

### Chart 2 — Species unlock map

Purpose: show which species the user owns and which species are still locked.

Source: shop catalog and shop inventory from the server.

Chart type: grid of species tiles grouped by canopy.

Each tile should show:
- species name or id
- owned state
- rarity
- unlock cost in XP

Unique representation:
- Owned species tiles use a filled border.
- Locked species tiles use a dashed border.
- Tiles are placed by canopy family so related species sit near each other.
- A small rarity marker distinguishes common, rare, legendary, and starter species.

Status: PLANNED. Real species catalogue is in the codebase; the full tile list is large and can be generated from source.

### Chart 3 — Roadmap progress stacked diagram

Purpose: show a single roadmap as stacked phases with step completion.

Source: `GET /api/goals/:id/roadmap` and goal state.

Chart type: stacked horizontal phase bar.

Each phase shows:
- phase title
- step count
- completed step count
- dependency links to other phases

Unique representation:
- Each phase is one horizontal segment.
- Steps inside a phase are shown left to right in order.
- Completed steps are shown solid.
- Incomplete steps are shown hollow.
- A dependency link is drawn as a thin curved arrow from a finished step to the phase that depends on it.

Status: PLANNED.

### Chart 4 — Ranked rating path

Purpose: show how a player's rating changed over time across matches.

Source: rated matches and rating history.

Chart type: step line chart, rating on the vertical axis, match time on the horizontal axis.

Each point should show:
- match time
- rating after the match
- win or loss

Unique representation:
- Wins are drawn as upward steps with a filled marker.
- Losses are drawn as downward steps with a hollow marker.
- A horizontal band shows the starting rating so changes are easy to read.
- Only rated matches are plotted; practice sessions are excluded.

Status: PLANNED from ranked match data. Rating cooldown and daily cap were not exercised in the earlier verification pass, so the charted path is real only for the matches that were observed.

### Chart 5 — Forest growth stage distribution

Purpose: show how many trees the user has in each growth stage.

Source: `GET /api/forest/trees` and the tree stage fields.

Chart type: horizontal stage ladder.

Stages in order:
- sapling
- bush
- shrub
- small
- mature

Unique representation:
- Each stage is one row.
- The row length is proportional to the number of trees in that stage.
- A small tree icon marks the stage.
- A second line shows alive versus total trees in that stage when both are available.

Status: PLANNED from server trees. Purchased species, tree inventory, and some profile statistics are local-only in the earlier verification pass, so the server tree count is only part of the picture.

### Chart 6 — Session outcome mix

Purpose: show how many sessions ended as completed, failed, abandoned, or otherwise.

Source: `focus_sessions` outcome values from the stats summary path.

Chart type: single-ring donut.

Segments:
- completed
- other outcomes
- not yet ended sessions, if shown

Unique representation:
- Completed sessions are highlighted.
- The center of the donut shows total sessions and completed sessions.
- The chart uses plain labels only; no fabricated percentages.

Status: PLANNED from focus session outcomes.

### Chart 7 — Daily streak window

Purpose: show the current streak and the recent days that contributed to it.

Source: the streak query in the summary path.

Chart type: calendar strip for the last 30 days.

Each day should show:
- whether the user completed at least one session on that day
- whether the day is part of the current streak

Unique representation:
- Completed days are marked solid.
- Streak days are marked with a stronger border.
- Days outside the streak are dimmed.
- The strip starts with today and moves backward.

Status: PLANNED from the streak query in the stats summary path.

### Chart 8 — Account economy snapshot

Purpose: show the current account totals in one compact visual.

Source: `GET /api/stats/summary` account and totals fields.

Chart type: compact scorecard grid.

Each card shows:
- XP
- cosmetic currency
- wither
- trees
- trees alive
- purchases
- current streak
- rating

Unique representation:
- Cards use plain numbers only, not invented targets.
- One card shows the current streak.
- One card shows rating.
- The layout is a small set of equal cards, not a single crowded table.

Status: PLANNED from the summary endpoint.

### Chart 9 — 24-hour session timeline

Purpose: show when sessions happened across the day, using the UTC dates from completed sessions.

Source: the streak and daily query pattern.

Chart type: horizontal 24-hour clock strip.

Each hour shows:
- whether any completed session ended in that hour on a chosen day

Unique representation:
- The strip represents hours 0 to 23 in UTC.
- Active hours are marked solid.
- The user's local timezone can be converted before plotting, because the server stores UTC dates.
- Only completed sessions with a non-null ended_at are used.

Status: PLANNED from the daily query pattern in the stats path.

### Chart 10 — Roadmap dependency graph skeleton

Purpose: show the structure of roadmap dependencies without fabricated layout.

Source: `roadmap_dependencies` and `roadmap_nodes` for one roadmap.

Chart type: directed graph skeleton.

Each node shows:
- node id or title
- phase
- step state

Each edge shows:
- dependency direction
- whether the dependency is satisfied

Unique representation:
- The drawing starts from the earliest node and follows dependencies forward.
- Circular dependencies are rejected in the service layer, so the graph is a directed acyclic structure when the rules are met.
- A node with all dependencies satisfied is shown in one color; a node waiting on a dependency is shown in another.

Status: PLANNED from the roadmap service dependency rules.

### Chart placeholders for images

The following images are placeholders only.

[CHART PLACEHOLDER: Daily focus minutes, sessions, and XP]

[CHART PLACEHOLDER: Species unlock map]

[CHART PLACEHOLDER: Roadmap progress stacked diagram]

[CHART PLACEHOLDER: Ranked rating path]

[CHART PLACEHOLDER: Forest growth stage distribution]

[CHART PLACEHOLDER: Session outcome mix]

[CHART PLACEHOLDER: Daily streak window]

[CHART PLACEHOLDER: Account economy snapshot]

[CHART PLACEHOLDER: 24-hour session timeline]

[CHART PLACEHOLDER: Roadmap dependency graph skeleton]

Status: PLACEHOLDER for all chart images.

### Real data example for Chart 1 — session timeline shape

This example uses real session evidence from the earlier verification pass. It is a small realistic input shape for Chart 1, not a fabricated long series.

Table — Sample daily series shape

| day | sessions | completed | xp | focusMinutes |
|---|---|---|---|---|
| 2026-12-23 | 1 | 1 | 30 | 5 |
| 2026-12-23 | 1 | 1 | 30 | 5 |

These two entries reflect two separate 5-minute completed sessions observed in the earlier verification pass, each rewarding 30 XP and planting one oak tree at stage small with `focus_minutes=5`.

Status: CONFIRMED from the earlier verification pass evidence.

This example is a starting point for Chart 1. The full chart should use the real daily endpoint response for the chosen user and time window.

Status: CONFIRMED as example shape only.

### Real data example for Chart 1 — verified user daily series

This example uses real rows read directly from the database for one existing user. It is not a fabricated series.

Source: `focus_sessions` rows for user `032b7394a488484383f480297c369de72aed7b50be0e41b681e7767591f83ab2`, with one completed session on 2026-12-21.

Table — Verified daily series for one user

| day | sessions | completed | xp | focusMinutes |
|---|---|---|---|---|
| 2026-12-21 | 1 | 1 | 0 | 0 |

Notes:
- The session on 2026-12-21 has `mode=pomodoro`, `status=completed`, `outcome=completed`, `active_focus_seconds=5`.
- In this row, `xp_awarded=0` and `reward_eligible=0`, so the XP and qualifying focus minutes are both 0 for the chart query.
- This row is why the Chart 1 example can show a completed session with no XP line rise on that day.

Status: CONFIRMED from direct database read of `focus_sessions`.

This example shows that Chart 1 must accept zero-XP completed sessions. A chart that only plots XP when sessions happen would be wrong for this user.

Status: CONFIRMED as chart behavior note.

### Chart 1 — concrete visual rules

These rules turn the Chart 1 specification into a concrete drawing rule.

Table — Chart 1 visual rules

| Element | Rule |
|---|---|
| X axis | UTC day labels from the daily endpoint, ascending |
| Left Y axis | Focus minutes as a filled area, starting from 0 |
| Right Y axis | Sessions line and XP dots |
| Sessions line | One point per day; uses the `sessions` field for any ended session; 0 on days with no response row |
| Completed | Shown in the tooltip only; it is not a separate mark |
| XP dots | Dot only on days where XP is greater than 0 |
| Blank days | Leave the area flat and the sessions line at 0 |
| Legend | Show focus minutes, sessions, and XP separately |
| Tooltip | Show day, sessions, completed, xp, and focusMinutes from the endpoint |

Status: PLANNED as concrete rule set.

This rule set is checked against the verified user series above. On 2026-12-21, the sessions line should be at 1, the focus area should stay at 0, and the XP dot should be absent.

Status: CONFIRMED as consistent with the verified row.

### Chart 1 — detailed layout notes

These notes refine the Chart 1 visual rules into a concrete layout. Chart 1 is not built yet. The geometry, spacing, and mark sizes are PLANNED. The data rules and color tokens are CONFIRMED from `stats.js`, `tokens.css`, and `tailwind.config.js`.

Table — Chart 1 layout regions

| Region | Position and size | Content |
|---|---|---|
| Card | Full column width; reuses the `panel panel--padded` card used by WeeklyChart and ActivityHeatmap | Chart 1 only |
| Title row | Top of card; flex row, baseline aligned, 16px bottom gap | Left: `Daily focus`. Right: `Last N days`, where N is the `days` field from the response |
| Legend row | Below the title row, 8px bottom gap | Three keys in fixed order: Focus minutes, Sessions, XP |
| SVG frame | Below the legend; viewBox `0 0 720 300`; `max-w-full h-auto` | Plot area, axes, gridlines, and marks |
| Footer | Below the SVG, 12px top gap | One summary sentence and the data-table toggle |

Table — Chart 1 plot geometry

| Part | Value | Note |
|---|---|---|
| Left margin | 48 | Holds the left tick labels and the `min` axis label |
| Right margin | 48 | Holds the right tick labels and the `sessions` axis label |
| Top margin | 20 | Leaves room for the tallest XP dot |
| Bottom margin | 36 | Holds the day tick labels |
| Plot area | x=48, y=20, width=624, height=244 | Clip all marks to this rectangle |
| Baseline | y=264 | Zero line for both scales |
| Day slot width | 624 / N | N is the number of day slots from the rule below |

X axis rules:
- Use one slot per UTC calendar day, left to right, ascending. Use the returned `day` strings as they are.
- Build the slot list from the response `days` value: start with `days` UTC days ending on today (UTC). If a returned row falls before the first slot, prepend it. If a row falls after the last slot, append it. This keeps every returned row visible, because the server filters on a timestamp cutoff and the first day can be partial.
- N is normally `days`, and it can be `days + 1`. Do not drop returned rows to force exactly `days` slots.
- Plot each returned row on its matching slot. Slots with no row stay empty.
- Draw at most 6 x tick labels: first day, last day, and up to 4 evenly spaced days between them. Format as `21 Dec` (day then short month).
- At a card width below 480px, draw only the first and last x labels.
- If the response has no rows, hide the plot and show the empty state text. Do not draw empty axes.

Table — Chart 1 scales and ticks

| Axis | Range | Ticks | Label |
|---|---|---|---|
| Left | 0 to the nice ceiling of the maximum `focusMinutes`; top value is at least 1 | 0, midpoint (one decimal at most), top | `min` |
| Right | 0 to the nice ceiling of the maximum `sessions`; top value is at least 1 | 0, rounded midpoint (whole number), top; drop a midpoint that equals 0 or top | `sessions` |
| XP height | Independent 0-to-peak height inside the same plot area | No axis ticks | Peak shown in the XP legend key |

- Nice ceiling: the smallest value of the form 1, 2, or 5 × 10^n that is equal to or greater than the maximum. Example: a maximum of 34 gives a top of 50; a maximum of 5 gives a top of 5.
- Draw one horizontal 1px gridline at each left-axis tick in `line2`. Draw the baseline in `line`.
- Set `vector-effect="non-scaling-stroke"` on axis lines, gridlines, and the sessions line.
- Do not draw a second numeric axis for XP. Place each XP dot at `y = 264 - (xp / maxXp) × 244`, where `maxXp` is the peak `xp` in the window. When `maxXp = 0`, draw no XP dots.
- Why: `sessions` and `xp` differ by a large factor. A 5-minute session can give 30 XP and still count as 1 session. A shared raw axis would flatten the sessions line. The tooltip and legend carry the exact values.
- `focusMinutes` is already rounded to whole minutes by the endpoint. Plot it as returned; do not re-round it.

Table — Chart 1 marks

| Series | Mark | Geometry | Style | Zero or gap rule |
|---|---|---|---|---|
| Focus minutes | Area plus top stroke | Straight segment between day centers; closes to the baseline | Fill `brand-500` at 18% opacity; stroke `brand-500`, 2px | `focusMinutes = 0` or a gap day sits on the baseline |
| Sessions | Polyline | Straight segment between day centers at the `sessions` height | Stroke `info`, 1.5px; no point markers | A gap day counts as 0, so the line returns to the baseline |
| XP | Circles | Centered on the day slot; radius = 3px + 4px × sqrt(xp / maxXp), so 3–7px | Fill `accent-500`; 1px ring in `surface` | Draw only when `xp > 0`; no circle for 0 or a gap day |

- Color sources: `brand-500` #3E844E, `accent-500` #D08A3C, `info` #4A8FC2, `surface`, `line`, `line2`, `muted`, and `ink`.
- `brand-500` is 3.97:1 against the light canvas per `tokens.css`. The `info` line and the 18% area fill still need a contrast check when the chart is built (PLANNED check).
- Tokens that read CSS variables (`fill-surface`, `stroke-line2`, `text-muted`) follow dark mode. Fixed hexes (`brand-500`, `accent-500`, `info`) do not. The `surface` ring keeps the XP dots readable on both themes.
- Keep the layer order bottom to top: gridlines, focus area, sessions line, XP dots, hover line, tooltip.
- Do not use gradients, hatch, or animation to carry data. Limit motion to a 150ms tooltip fade (`--motion-micro`).

Table — Chart 1 legend and totals

| Key | Swatch | Label | Total shown |
|---|---|---|---|
| Focus minutes | 12×8px rounded rect, `brand-500` at 18% fill with a 2px `brand-500` top edge | Focus minutes | Sum of `focusMinutes` + ` min` |
| Sessions | 16px line in `info` | Sessions | Sum of `sessions` |
| XP | 7px circle in `accent-500` | XP | Sum of `xp`; show `XP · 0` when the sum is 0 |

- Keep the order fixed: Focus minutes, Sessions, XP. It matches the left axis, the right axis, and the dot layer.
- Use 12px `muted` text for the keys. Take each total from the returned rows only. Do not show totals when there are no rows.

Tooltip and day cursor:
- Draw one invisible hit strip per day slot over the full plot height. Each strip covers its slot width, so a zero day can also be hovered.
- On hover or keyboard focus, draw a 1px vertical line in `line` at the slot center, from y=20 to y=264. Draw it behind the XP dots and above the area.
- Tooltip box: `surface` background, `line` border, `shadow-pop`, 12px text.
- Tooltip content for a returned day row: line 1 is the UTC date, for example `21 Dec 2026`. Then one row per endpoint field: `Focus minutes`, `Sessions`, `Completed`, `XP`. Show raw values, even when they are 0.
- Tooltip content for a gap day: the date and `No session ended on this day`. Do not show zero fields for a row that does not exist.
- Reference case: the verified 2026-12-21 row shows `Focus minutes 0`, `Sessions 1`, `Completed 1`, `XP 0`.
- Position the tooltip 8px above the slot and align it to the slot start. Flip it left for the last two slots and right for the first two slots. On narrow screens, pin it to the card edges.
- Keyboard: give the SVG frame `tabindex="0"`. Left and Right arrows move the day cursor. Home and End jump to the first and last day. Escape clears the cursor. Announce tooltip content through an `aria-live="polite"` region.

Table — Chart 1 states

| State | Drawing rule |
|---|---|
| Loading | Keep the card height. Show `Loading daily focus…` in muted text. Do not draw axes or fake marks. |
| No rows | Hide the SVG plot. Show `No sessions ended in this window.` below the title. |
| Rows present, all XP at 0 | Draw the area flat at 0, the sessions line at its real values, and no XP dots. Legend shows `XP · 0`. |
| Rows present, all focus minutes at 0 | Left scale is 0 to 1. The area stays on the baseline. Do not scale it up. |
| All values equal | Apply the same nice-ceiling rule. The line sits at its true height, not at the top edge. |
| 1 day only | Draw one slot centered in the plot area with the same marks. Show that one date on the x axis. |
| Many days (up to 365) | Slot width shrinks. Draw the area and line only; add no point markers to the sessions line. Thin x labels to first, last, and up to 4 between. |
| Endpoint error | Show `Daily focus could not be loaded.` with a retry control. Do not draw a partial chart. |

- Do not add a `completed` mark. `completed` is a subset of `sessions`. It stays a tooltip field only. The endpoint counts every ended session in `sessions`, so the line must use `sessions` and not `completed`.

Accessibility and data table:
- Give the SVG `role="img"` and a summary `aria-label`: `Daily focus over N days: F focus minutes, S sessions, X XP.` This follows the pattern in WeeklyChart and ActivityHeatmap.
- Add a `<details>` toggle `View data table` below the footer. List one row per returned day with the fields `day`, `sessions`, `completed`, `xp`, and `focusMinutes`. Do not list gap days, because the endpoint does not return them. The table is the exact payload, not a rebuilt series.
- Do not rely on color alone. Each series has a different shape (area, line, circle) and a labeled legend key.
- Text uses `ink`, `muted`, and `faint`, which pass AA per `tokens.css`. The `info` line and the 18% area fill still need a contrast check when the chart is built.

Status: PLANNED as detailed layout notes. The geometry, sizes, and state drawings are not implemented yet.

Status: CONFIRMED for the data rules. The `sessions`, `completed`, `xp`, and `focusMinutes` meanings come from `04-FRONTEND/server/routes/stats.js`. The query groups existing `focus_sessions` rows, so days with no session row are absent from the response.

Status: CONFIRMED for the design tokens. Colors, spacing, motion, and breakpoints come from `04-FRONTEND/app/src/CSS/tokens.css` and `04-FRONTEND/app/config/tailwind.config.js`. The pure-SVG chart approach matches `WeeklyChart.jsx` and `ActivityHeatmap.jsx`, which use `role="img"` and SVG viewBox scaling.

### Real data example for Chart 5 — forest stage distribution

This example uses real tree data read directly from the database.

Source: `trees` table, stage counts across all users.

Table — Forest stage distribution, all users

| stage | count |
|---|---|
| small | 45 |
| mature | 12 |

Notes:
- The only stages present in the database are `small` and `mature`.
- No rows exist for `sapling`, `bush`, or `shrub` in the database at the time of this read.
- The Chart 5 ladder must still show all five stages in the same fixed order, with zero for stages that have no trees.

Status: CONFIRMED from direct database read of `trees`.

### Chart 5 — concrete visual rules

Table — Chart 5 visual rules

| Element | Rule |
|---|---|
| Y axis | Five stages in fixed order: sapling, bush, shrub, small, mature |
| Bar length | Proportional to the count for that stage |
| Zero stage | Draw the bar as zero-length with a tick label and a 0 in the label |
| Stage order | Keep the order the same for every user, even when some stages are empty |
| Alive marker | Show alive trees where the data is available |
| Totals label | Show total trees in the stage where both total and alive are known |

Status: PLANNED as concrete rule set.

This rule set is checked against the verified stage distribution above. The chart must show `small` at 45 and `mature` at 12, with `sapling`, `bush`, and `shrub` shown at 0.

Status: CONFIRMED as consistent with the verified distribution.

### Real data example for Chart 4 — ranked rating path

This example notes the ranked data available at the time of this read.

Source: `ranked_matches` and `ratings`.

Table — Ranked matches available

| User | Ranked matches |
|---|---|
| First user in the database | 0 |

Notes:
- `ranked_matches` is empty in the current database.
- One user has a rating row of 1140 with 7 wins, 2 losses, and 1 draw.
- The Chart 4 rating path cannot be drawn from ranked matches for the first user because there are no matches to plot.

Status: CONFIRMED from direct database read of `ranked_matches` and `ratings`.

This example shows that Chart 4 is real only when ranked matches exist. When the table is empty, the chart must show an empty state note, not a fake line.

Status: CONFIRMED as chart behavior note.

### Chart 4 — concrete visual rules

Table — Chart 4 visual rules

| Element | Rule |
|---|---|
| X axis | Match time, oldest first |
| Y axis | Rating after the match |
| Win point | Upward step with filled marker |
| Loss point | Downward step with hollow marker |
| Starting band | Horizontal band at the starting rating |
| Empty state | Show a note that no rated matches exist for this user |
| Data source | Only ranked matches, not practice sessions |

Status: PLANNED as concrete rule set.

This rule set is checked against the verified empty `ranked_matches` table. The chart for the first user must show the empty state note.

Status: CONFIRMED as consistent with the verified empty table.

### Chart 8 — real data example and concrete rules

Source: `GET /api/stats/summary` totals shape and the account view.

Table — Account economy snapshot fields

| Card | Source field |
|---|---|
| XP | account.xp or totals.xp |
| Cosmetic currency | account.cosmeticCurrency |
| Wither | account.wither |
| Trees | totals.trees |
| Trees alive | totals.treesAlive |
| Purchases | totals.purchases |
| Current streak | currentStreak |
| Rating | rating |

Table — Chart 8 visual rules

| Element | Rule |
|---|---|
| Layout | Small grid of equal cards |
| Numbers | Plain numbers only, no invented targets |
| Streak card | One card shows the current streak |
| Rating card | One card shows the rating |
| Empty field | Show 0 where the endpoint returns 0 |

Status: PLANNED as concrete rule set.

This rule set is checked against the summary endpoint and account view code. The chart must use the same fields that the endpoint returns.

Status: CONFIRMED as consistent with the endpoint shape.

### Chart 2 — real data example and concrete rules

Source: shop catalog for species and the user's owned plants.

Table — Chart 2 visual rules

| Element | Rule |
|---|---|
| Tile grid | Group tiles by canopy family |
| Owned tile | Filled border |
| Locked tile | Dashed border |
| Tile label | Species identifier |
| Rarity marker | Small marker for common, rare, legendary, or starter |
| Unlock cost | XP cost shown on the tile |

Status: PLANNED as concrete rule set.

This rule set is checked against the shop source for species. A real tile list can be generated from that source, but the chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Chart 3 — real data example and concrete rules

Source: roadmap nodes and dependencies for one roadmap.

Table — Chart 3 visual rules

| Element | Rule |
|---|---|
| Phase bar | One horizontal segment per phase |
| Step order | Steps inside a phase left to right in order |
| Completed step | Solid fill |
| Incomplete step | Hollow fill |
| Dependency link | Thin curved arrow from a finished step to the phase that depends on it |
| DAG check | The structure must stay acyclic when dependency rules are met |

Status: PLANNED as concrete rule set.

This rule set is checked against the roadmap dependency rules in the service layer. The chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Chart 6 — real data example and concrete rules

Source: focus session outcomes.

Table — Chart 6 visual rules

| Element | Rule |
|---|---|
| Chart type | Single-ring donut |
| Highlight | Completed sessions highlighted |
| Center label | Total sessions and completed sessions |
| Labels | Plain labels only, no invented percentages |
| Other outcomes | Show other outcomes as separate segments when data exists |

Status: PLANNED as concrete rule set.

This rule set is checked against the focus session outcomes path. The chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Chart 7 — real data example and concrete rules

Source: streak query in the summary path.

Table — Chart 7 visual rules

| Element | Rule |
|---|---|
| Chart type | Calendar strip for the last 30 days |
| Completed day | Solid mark |
| Streak day | Stronger border |
| Non-streak day | Dimmed |
| Direction | Start with today and move backward |
| Date source | UTC dates from completed sessions |

Status: PLANNED as concrete rule set.

This rule set is checked against the streak query in the summary path. The chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Chart 9 — real data example and concrete rules

Source: daily query pattern in the stats path.

Table — Chart 9 visual rules

| Element | Rule |
|---|---|
| Chart type | Horizontal 24-hour clock strip |
| Hour axis | Hours 0 to 23 in UTC |
| Active hour | Solid mark where a completed session ended in that hour |
| Local timezone | Convert before plotting when local time is wanted |
| Data filter | Only completed sessions with a non-null ended_at |

Status: PLANNED as concrete rule set.

This rule set is checked against the daily query pattern in the stats path. The chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Chart 10 — real data example and concrete rules

Source: roadmap dependencies and roadmap nodes for one roadmap.

Table — Chart 10 visual rules

| Element | Rule |
|---|---|
| Chart type | Directed graph skeleton |
| Node label | Node id or title |
| Phase color | One color for a node whose dependencies are satisfied |
| Waiting color | Another color for a node waiting on a dependency |
| Edge direction | Dependency direction |
| Edge state | Satisfied or waiting |
| Start rule | Start from the earliest node and follow dependencies forward |

Status: PLANNED as concrete rule set.

This rule set is checked against the roadmap service dependency rules. The chart image is not drawn yet.

Status: PLANNED as chart image pending.

### Evidence note for all chart examples

The real data examples above come from direct reads of the database or from the earlier verification pass. They are small, real examples. They are not long fabricated series.

Status: CONFIRMED as evidence note.

If a chart needs more points, the real endpoint or database query must be used. The report must not invent data to fill a chart.

Status: CONFIRMED as rule.

