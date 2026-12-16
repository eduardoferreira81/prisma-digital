# Midnight Premium application icons (QA)

The constitutional asset is [the approved, unchanged lockup](prisma-digital-original.png); never redraw, recolor, vectorize, invert, or approximate the facets. The original 250 × 271 RGB file combines the symbol and wordmark. Use it intact in corporate surfaces. It is not a transparent symbol source.

The new icon family is a derivative for small OS contexts only: crop coordinates (31, 0)–(221, 190) take the faceted mark out of the existing bitmap, without stretching it or synthesizing an alpha mask. Center the square crop at an 83% canvas ratio on a Midnight backing sampled from the original dark edge. Keep the opaque background because the approved lockup does not supply authoritative transparent pixels. Do not introduce a single-color tray variant without separate evidence and review.

| Surface | Source |
|---|---|
| EXE and installer/uninstaller | Matching ICO frames: 16, 20, 24, 32, 40, 48, 64, 96, 128 and 256 px |
| Electron window and FieldOps tray | 256 px rendition from the same frame family |
| Corporate lockups and materials | Original, unchanged PNG |

Regenerate with `python branding/render-app-icons.py`, using Pillow 13.0.0; use `--check` for byte-identical verification, including the source hash and all decoded frames. Native Explorer, taskbar, tray, shortcuts, setup/uninstall and DPI still require Windows captures. The tool does not replace the approved logo or grant trademark clearance.

## Corporate DS contract

Use [the Prisma Core Midnight Premium pilot tokens](../shared/prisma-core/pilot/theme/midnight-premium-tokens.css) as the reference for new shared primitives: semantic surfaces/content, borders/focus, primary/secondary/destructive actions, spacing/radius/type scales and status colors. Keep product-level accent values behind aliases. Map the three existing apps before replacing visual foundations; do not introduce an alternate set of page-level colors.

Check keyboard focus, labels, reading order, contrast, empty/error/disabled states, print neutrality, graphs and data density. Test Light, Dark and System separately, including profile-local persistence and an actual Windows preference change. Check 100%, 125% and 150% native scaling. Color-only states and controls that appear actionable but do nothing are not acceptable. A shared icon family is not proof of a full DS migration.
